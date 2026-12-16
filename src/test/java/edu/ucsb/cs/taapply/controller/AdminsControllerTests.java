package edu.ucsb.cs.taapply.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.ucsb.cs.taapply.ControllerTestCase;
import edu.ucsb.cs.taapply.entity.Admin;
import edu.ucsb.cs.taapply.entity.User;
import edu.ucsb.cs.taapply.repository.AdminRepository;
import edu.ucsb.cs.taapply.repository.HiringStaffRepository;
import edu.ucsb.cs.taapply.repository.InstructorRepository;
import edu.ucsb.cs.taapply.repository.UserRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MvcResult;

@WebMvcTest(controllers = AdminsController.class)
@Import(edu.ucsb.cs.taapply.testconfig.TestConfig.class)
@TestPropertySource(
    properties = "app.admin.emails=djensen@ucsb.edu,phtcon@ucsb.edu,acdamstedt@ucsb.edu")
public class AdminsControllerTests extends ControllerTestCase {

  @MockitoBean AdminRepository adminRepository;
  @MockitoBean InstructorRepository instructorRepository;
  @MockitoBean HiringStaffRepository hiringStaffRepository;
  @MockitoBean UserRepository userRepository;

  // Authorization tests for post

  @Test
  public void logged_out_users_cannot_post() throws Exception {
    mockMvc
        .perform(post("/api/admin/post?email=test@ucsb.edu").with(csrf()))
        .andExpect(status().is(403));
  }

  @WithMockUser(roles = {"USER"})
  @Test
  public void logged_in_regular_users_cannot_post() throws Exception {
    mockMvc
        .perform(post("/api/admin/post?email=test@ucsb.edu").with(csrf()))
        .andExpect(status().is(403));
  }

  // Authorization tests for get all

  @Test
  public void logged_out_users_cannot_get_all() throws Exception {
    mockMvc.perform(get("/api/admin/all")).andExpect(status().is(403));
  }

  @WithMockUser(roles = {"USER"})
  @Test
  public void logged_in_users_cannot_get_all() throws Exception {
    mockMvc.perform(get("/api/admin/all")).andExpect(status().is(403));
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void logged_in_admin_can_get_all() throws Exception {
    mockMvc.perform(get("/api/admin/all")).andExpect(status().is(200));
  }

  @Test
  public void logged_out_users_cannot_get_paged_users() throws Exception {
    mockMvc.perform(get("/api/admin/users")).andExpect(status().is(403));
  }

  @WithMockUser(roles = {"USER"})
  @Test
  public void logged_in_users_cannot_get_paged_users() throws Exception {
    mockMvc.perform(get("/api/admin/users")).andExpect(status().is(403));
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void logged_in_admin_can_get_paged_users() throws Exception {
    when(userRepository.findAll(any(PageRequest.class)))
        .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 10, Sort.by("id")), 0));
    mockMvc.perform(get("/api/admin/users")).andExpect(status().is(200));
  }

  // Authorization tests for delete

  @Test
  public void logged_out_users_cannot_delete() throws Exception {
    mockMvc
        .perform(delete("/api/admin/delete?email=someone@gmail.com").with(csrf()))
        .andExpect(status().is(403));
  }

  @WithMockUser(roles = {"USER"})
  @Test
  public void logged_in_regular_users_cannot_delete() throws Exception {
    mockMvc
        .perform(delete("/api/admin/delete?email=someone@gmail.com").with(csrf()))
        .andExpect(status().is(403));
  }

  // Functionality tests

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void an_admin_user_can_post_a_new_admin() throws Exception {
    Admin admin = Admin.builder().email("newadmin@ucsb.edu").build();
    when(adminRepository.save(eq(admin))).thenReturn(admin);

    MvcResult response =
        mockMvc
            .perform(post("/api/admin/post?email=newadmin@ucsb.edu").with(csrf()))
            .andExpect(status().isOk())
            .andReturn();

    verify(adminRepository, times(1)).save(admin);
    String expectedJson = mapper.writeValueAsString(admin);
    String responseString = response.getResponse().getContentAsString();
    assertEquals(expectedJson, responseString);
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void an_admin_user_can_post_a_new_admin_and_email_is_sanitized() throws Exception {
    Admin admin = Admin.builder().email("newadmin@ucsb.edu").build();
    when(adminRepository.save(eq(admin))).thenReturn(admin);

    MvcResult response =
        mockMvc
            .perform(post("/api/admin/post?email= newadmin@ucsb.edu ").with(csrf()))
            .andExpect(status().isOk())
            .andReturn();

    verify(adminRepository, times(1)).save(admin);
    String expectedJson = mapper.writeValueAsString(admin);
    String responseString = response.getResponse().getContentAsString();
    assertEquals(expectedJson, responseString);
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void logged_in_admin_can_get_all_admins() throws Exception {
    List<String> adminEmailList = Arrays.asList("acdamstedt@ucsb.edu");

    // admin1 has logged in, so the users table knows their name; admin2 never has.
    Admin admin1 = Admin.builder().email("acdamstedt@ucsb.edu").build();
    User user1 =
        User.builder()
            .id(3L)
            .email("acdamstedt@ucsb.edu")
            .givenName("Andrew")
            .familyName("Damstedt")
            .build();
    Admin admin2 = Admin.builder().email("other@ucsb.edu").build();

    ArrayList<Admin> expectedAdmins = new ArrayList<>(Arrays.asList(admin1, admin2));
    List<AdminsController.AdminDTO> expectedAdminDTOs =
        List.of(
            new AdminsController.AdminDTO("acdamstedt@ucsb.edu", true, "Andrew", "Damstedt"),
            new AdminsController.AdminDTO("other@ucsb.edu", false, null, null));
    // The record's own accessors, since the JSON comparison below is built from the same record.
    AdminsController.AdminDTO dto1 =
        new AdminsController.AdminDTO(admin1, adminEmailList, Optional.of(user1));
    AdminsController.AdminDTO dto2 =
        new AdminsController.AdminDTO(admin2, adminEmailList, Optional.empty());
    assertEquals(expectedAdminDTOs, List.of(dto1, dto2));
    assertEquals("acdamstedt@ucsb.edu", dto1.email());
    assertTrue(dto1.isInAdminEmails());
    assertEquals("Andrew", dto1.givenName());
    assertEquals("Damstedt", dto1.familyName());
    assertEquals("other@ucsb.edu", dto2.email());
    assertFalse(dto2.isInAdminEmails());
    assertNull(dto2.givenName());
    assertNull(dto2.familyName());

    when(adminRepository.findAll()).thenReturn(expectedAdmins);
    when(userRepository.findByEmail("acdamstedt@ucsb.edu")).thenReturn(Optional.of(user1));
    when(userRepository.findByEmail("other@ucsb.edu")).thenReturn(Optional.empty());

    MvcResult response =
        mockMvc.perform(get("/api/admin/all")).andExpect(status().isOk()).andReturn();

    verify(adminRepository, times(1)).findAll();
    verify(userRepository, times(1)).findByEmail("acdamstedt@ucsb.edu");
    verify(userRepository, times(1)).findByEmail("other@ucsb.edu");
    String expectedJson = mapper.writeValueAsString(expectedAdminDTOs);
    String responseString = response.getResponse().getContentAsString();
    assertEquals(expectedJson, responseString);
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void logged_in_admin_can_get_paged_users_with_roles() throws Exception {
    User user1 =
        User.builder()
            .id(1L)
            .givenName("Phill")
            .familyName("Conrad")
            .email("phtcon@ucsb.edu")
            .lastOnline(Instant.parse("2026-04-01T17:30:00Z"))
            .build();
    User user2 =
        User.builder()
            .id(2L)
            .givenName("Craig")
            .familyName("Zzyxx")
            .email("craig.zzyzx@example.org")
            .build(); // a row from before last_online existed: null

    PageRequest pageRequest = PageRequest.of(0, 10, Sort.by("id"));
    Page<User> usersPage = new PageImpl<>(List.of(user1, user2), pageRequest, 2);
    // user1 is an admin and hiring staff, user2 an instructor: the roles are independent, so a user
    // may hold any combination of them (issue #504).
    List<AdminsController.UserDTO> expectedUsers =
        List.of(
            new AdminsController.UserDTO(user1, true, false, true),
            new AdminsController.UserDTO(user2, false, true, false));
    AdminsController.UsersPageDTO expectedPage =
        new AdminsController.UsersPageDTO(expectedUsers, 0, 10, 2, 1);

    when(userRepository.findAll(eq(pageRequest))).thenReturn(usersPage);
    when(adminRepository.existsByEmail("phtcon@ucsb.edu")).thenReturn(true);
    when(instructorRepository.existsByEmail("phtcon@ucsb.edu")).thenReturn(false);
    when(hiringStaffRepository.existsByEmail("phtcon@ucsb.edu")).thenReturn(true);
    when(adminRepository.existsByEmail("craig.zzyzx@example.org")).thenReturn(false);
    when(instructorRepository.existsByEmail("craig.zzyzx@example.org")).thenReturn(true);
    when(hiringStaffRepository.existsByEmail("craig.zzyzx@example.org")).thenReturn(false);

    MvcResult response =
        mockMvc.perform(get("/api/admin/users")).andExpect(status().isOk()).andReturn();

    verify(userRepository, times(1)).findAll(pageRequest);
    verify(adminRepository, times(1)).existsByEmail("phtcon@ucsb.edu");
    verify(instructorRepository, times(1)).existsByEmail("phtcon@ucsb.edu");
    verify(adminRepository, times(1)).existsByEmail("craig.zzyzx@example.org");
    verify(instructorRepository, times(1)).existsByEmail("craig.zzyzx@example.org");
    verify(hiringStaffRepository, times(1)).existsByEmail("phtcon@ucsb.edu");
    verify(hiringStaffRepository, times(1)).existsByEmail("craig.zzyzx@example.org");
    String expectedJson = mapper.writeValueAsString(expectedPage);
    String responseString = response.getResponse().getContentAsString();
    assertEquals(expectedJson, responseString);
    assertTrue(responseString.contains("\"lastOnline\":\"2026-04-01T17:30:00Z\""));
    // The records' own accessors, since the JSON comparison above is built from the same records.
    AdminsController.UserDTO dto1 = expectedUsers.get(0);
    assertEquals(1L, dto1.id());
    assertEquals("Phill", dto1.givenName());
    assertEquals("Conrad", dto1.familyName());
    assertEquals("phtcon@ucsb.edu", dto1.email());
    assertTrue(dto1.admin());
    assertFalse(dto1.instructor());
    assertTrue(dto1.hiringStaff());
    assertEquals(Instant.parse("2026-04-01T17:30:00Z"), dto1.lastOnline());
    AdminsController.UserDTO dto2 = expectedUsers.get(1);
    assertFalse(dto2.admin());
    assertTrue(dto2.instructor());
    assertFalse(dto2.hiringStaff());
    assertNull(dto2.lastOnline());
    assertEquals(0, expectedPage.number());
    assertEquals(2, new AdminsController.UsersPageDTO(List.of(), 2, 10, 0, 0).number());
    assertEquals(10, expectedPage.size());
    assertEquals(2L, expectedPage.totalElements());
    assertEquals(1, expectedPage.totalPages());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void admin_can_delete_an_admin() throws Exception {
    Admin admin = Admin.builder().email("someone@gmail.com").build();
    when(adminRepository.findByEmail("someone@gmail.com")).thenReturn(Optional.of(admin));

    MvcResult response =
        mockMvc
            .perform(delete("/api/admin/delete?email=someone@gmail.com").with(csrf()))
            .andExpect(status().isOk())
            .andReturn();

    verify(adminRepository, times(1)).findByEmail("someone@gmail.com");
    verify(adminRepository, times(1)).delete(any());
    Map<String, Object> json = responseToJson(response);
    assertEquals("Admin with id someone@gmail.com deleted", json.get("message"));
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void admin_tries_to_delete_non_existant_admin_and_gets_right_error_message()
      throws Exception {
    when(adminRepository.findByEmail("nobody@gmail.com")).thenReturn(Optional.empty());

    MvcResult response =
        mockMvc
            .perform(delete("/api/admin/delete?email=nobody@gmail.com").with(csrf()))
            .andExpect(status().isNotFound())
            .andReturn();

    verify(adminRepository, times(1)).findByEmail("nobody@gmail.com");
    Map<String, Object> json = responseToJson(response);
    assertEquals("Admin with id nobody@gmail.com not found", json.get("message"));
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void admin_tries_to_delete_an_ADMIN_EMAIL_and_gets_right_error_message() throws Exception {
    Admin admin = Admin.builder().email("acdamstedt@ucsb.edu").build();
    when(adminRepository.findByEmail("acdamstedt@ucsb.edu")).thenReturn(Optional.of(admin));

    MvcResult response =
        mockMvc
            .perform(delete("/api/admin/delete?email=acdamstedt@ucsb.edu").with(csrf()))
            .andExpect(status().is(403))
            .andReturn();

    verify(adminRepository, times(1)).findByEmail("acdamstedt@ucsb.edu");
    Map<String, Object> json = responseToJson(response);
    assertEquals("Forbidden to delete an admin from ADMIN_EMAILS list", json.get("message"));
  }
}
