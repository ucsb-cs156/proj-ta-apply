package edu.ucsb.cs.taapply.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.ucsb.cs.taapply.ControllerTestCase;
import edu.ucsb.cs.taapply.entity.FrozenColumn;
import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.repository.FrozenColumnRepository;
import edu.ucsb.cs.taapply.repository.RecruitmentRepository;
import edu.ucsb.cs.taapply.repository.UserRepository;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MvcResult;

/** The frozen-column boundary of a recruitment's tables (issue #525). */
@WebMvcTest(controllers = FrozenColumnController.class)
@Import(edu.ucsb.cs.taapply.testconfig.TestConfig.class)
public class FrozenColumnControllerTests extends ControllerTestCase {

  @MockitoBean FrozenColumnRepository frozenColumnRepository;
  @MockitoBean RecruitmentRepository recruitmentRepository;
  @MockitoBean UserRepository userRepository;

  private static final String TABLE = "recruitmentAssignments";
  private static final String URL =
      "/api/admin/frozencolumn?tableKey=" + TABLE + "&recruitmentId=7";
  private static final String PUT_URL = URL + "&columnId=lastName";

  private static final String NOTHING_FROZEN = "{\"columnId\":null}";

  private static FrozenColumn frozen(long id, String columnId) {
    return FrozenColumn.builder()
        .id(id)
        .tableKey(TABLE)
        .recruitmentId(7L)
        .columnId(columnId)
        .build();
  }

  private void recruitmentExists() {
    when(recruitmentRepository.findById(7L))
        .thenReturn(
            Optional.of(
                Recruitment.builder().id(7L).quarter("20264").type(RecruitmentType.TA).build()));
  }

  private void nothingIsFrozen() {
    when(frozenColumnRepository.findByTableKeyAndRecruitmentId(TABLE, 7L))
        .thenReturn(Optional.empty());
  }

  // ---- GET ----

  @Test
  public void logged_out_users_cannot_read_the_frozen_column() throws Exception {
    mockMvc.perform(get(URL)).andExpect(status().is(403));
    verify(frozenColumnRepository, never()).findByTableKeyAndRecruitmentId(any(), any());
  }

  @WithMockUser(roles = {"INSTRUCTOR"})
  @Test
  public void instructors_cannot_read_the_frozen_column() throws Exception {
    mockMvc.perform(get(URL)).andExpect(status().is(403));
    verify(frozenColumnRepository, never()).findByTableKeyAndRecruitmentId(any(), any());
  }

  @WithMockUser(roles = {"USER"})
  @Test
  public void ordinary_users_cannot_read_the_frozen_column() throws Exception {
    mockMvc.perform(get(URL)).andExpect(status().is(403));
    verify(frozenColumnRepository, never()).findByTableKeyAndRecruitmentId(any(), any());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void admin_gets_the_column_the_table_is_frozen_through() throws Exception {
    recruitmentExists();
    when(frozenColumnRepository.findByTableKeyAndRecruitmentId(TABLE, 7L))
        .thenReturn(Optional.of(frozen(1L, "lastName")));

    MvcResult response = mockMvc.perform(get(URL)).andExpect(status().isOk()).andReturn();

    assertEquals("{\"columnId\":\"lastName\"}", response.getResponse().getContentAsString());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void a_table_never_frozen_has_a_null_column() throws Exception {
    recruitmentExists();
    nothingIsFrozen();

    MvcResult response = mockMvc.perform(get(URL)).andExpect(status().isOk()).andReturn();

    assertEquals(NOTHING_FROZEN, response.getResponse().getContentAsString());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void reading_the_frozen_column_of_an_unknown_recruitment_is_a_404() throws Exception {
    when(recruitmentRepository.findById(7L)).thenReturn(Optional.empty());

    MvcResult response = mockMvc.perform(get(URL)).andExpect(status().isNotFound()).andReturn();

    Map<String, Object> json = responseToJson(response);
    assertEquals("EntityNotFoundException", json.get("type"));
    assertEquals("Recruitment with id 7 not found", json.get("message"));
    verify(frozenColumnRepository, never()).findByTableKeyAndRecruitmentId(any(), any());
  }

  // ---- PUT ----

  @Test
  public void logged_out_users_cannot_freeze_a_column() throws Exception {
    mockMvc.perform(put(PUT_URL).with(csrf())).andExpect(status().is(403));
    verify(frozenColumnRepository, never()).save(any());
  }

  @WithMockUser(roles = {"INSTRUCTOR"})
  @Test
  public void instructors_cannot_freeze_a_column() throws Exception {
    mockMvc.perform(put(PUT_URL).with(csrf())).andExpect(status().is(403));
    verify(frozenColumnRepository, never()).save(any());
  }

  @WithMockUser(roles = {"USER"})
  @Test
  public void ordinary_users_cannot_freeze_a_column() throws Exception {
    mockMvc.perform(put(PUT_URL).with(csrf())).andExpect(status().is(403));
    verify(frozenColumnRepository, never()).save(any());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void freezing_a_table_for_the_first_time_saves_a_new_row() throws Exception {
    recruitmentExists();
    nothingIsFrozen();

    MvcResult response =
        mockMvc.perform(put(PUT_URL).with(csrf())).andExpect(status().isOk()).andReturn();

    ArgumentCaptor<FrozenColumn> saved = ArgumentCaptor.forClass(FrozenColumn.class);
    verify(frozenColumnRepository).save(saved.capture());
    assertNull(saved.getValue().getId());
    assertEquals(TABLE, saved.getValue().getTableKey());
    assertEquals(7L, saved.getValue().getRecruitmentId());
    assertEquals("lastName", saved.getValue().getColumnId());
    verify(frozenColumnRepository, never()).delete(any());
    assertEquals("{\"columnId\":\"lastName\"}", response.getResponse().getContentAsString());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void freezing_through_another_column_moves_the_boundary_of_the_same_row()
      throws Exception {
    recruitmentExists();
    FrozenColumn existing = frozen(5L, "email");
    when(frozenColumnRepository.findByTableKeyAndRecruitmentId(TABLE, 7L))
        .thenReturn(Optional.of(existing));

    MvcResult response =
        mockMvc.perform(put(PUT_URL).with(csrf())).andExpect(status().isOk()).andReturn();

    ArgumentCaptor<FrozenColumn> saved = ArgumentCaptor.forClass(FrozenColumn.class);
    verify(frozenColumnRepository).save(saved.capture());
    assertSame(existing, saved.getValue());
    assertEquals(5L, saved.getValue().getId());
    assertEquals("lastName", saved.getValue().getColumnId());
    assertEquals(TABLE, saved.getValue().getTableKey());
    assertEquals(7L, saved.getValue().getRecruitmentId());
    assertEquals("{\"columnId\":\"lastName\"}", response.getResponse().getContentAsString());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void freezing_a_column_of_an_unknown_recruitment_is_a_404() throws Exception {
    when(recruitmentRepository.findById(7L)).thenReturn(Optional.empty());

    MvcResult response =
        mockMvc.perform(put(PUT_URL).with(csrf())).andExpect(status().isNotFound()).andReturn();

    assertEquals("Recruitment with id 7 not found", responseToJson(response).get("message"));
    verify(frozenColumnRepository, never()).save(any());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void a_column_id_as_long_as_the_database_column_is_stored() throws Exception {
    recruitmentExists();
    nothingIsFrozen();
    String longest = "c".repeat(FrozenColumnController.MAX_ID_LENGTH);
    assertEquals(64, longest.length());

    mockMvc.perform(put(URL + "&columnId=" + longest).with(csrf())).andExpect(status().isOk());

    ArgumentCaptor<FrozenColumn> saved = ArgumentCaptor.forClass(FrozenColumn.class);
    verify(frozenColumnRepository).save(saved.capture());
    assertEquals(longest, saved.getValue().getColumnId());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void a_column_id_longer_than_the_database_column_is_refused() throws Exception {
    recruitmentExists();
    nothingIsFrozen();

    MvcResult response =
        mockMvc
            .perform(put(URL + "&columnId=" + "c".repeat(65)).with(csrf()))
            .andExpect(status().isBadRequest())
            .andReturn();

    Map<String, Object> json = responseToJson(response);
    assertEquals("IllegalArgumentException", json.get("type"));
    assertEquals("columnId must be between 1 and 64 characters", json.get("message"));
    verify(frozenColumnRepository, never()).save(any());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void a_blank_column_id_is_refused() throws Exception {
    recruitmentExists();
    nothingIsFrozen();

    MvcResult response =
        mockMvc
            .perform(put(URL).param("columnId", " ").with(csrf()))
            .andExpect(status().isBadRequest())
            .andReturn();

    assertEquals(
        "columnId must be between 1 and 64 characters", responseToJson(response).get("message"));
    verify(frozenColumnRepository, never()).save(any());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void a_table_key_longer_than_the_database_column_is_refused() throws Exception {
    recruitmentExists();

    MvcResult response =
        mockMvc
            .perform(
                put("/api/admin/frozencolumn?recruitmentId=7&columnId=lastName&tableKey="
                        + "t".repeat(65))
                    .with(csrf()))
            .andExpect(status().isBadRequest())
            .andReturn();

    assertEquals(
        "tableKey must be between 1 and 64 characters", responseToJson(response).get("message"));
    verify(frozenColumnRepository, never()).save(any());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void a_blank_table_key_is_refused() throws Exception {
    recruitmentExists();

    MvcResult response =
        mockMvc
            .perform(
                put("/api/admin/frozencolumn?recruitmentId=7&columnId=lastName&tableKey=")
                    .with(csrf()))
            .andExpect(status().isBadRequest())
            .andReturn();

    assertEquals(
        "tableKey must be between 1 and 64 characters", responseToJson(response).get("message"));
    verify(frozenColumnRepository, never()).save(any());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void a_table_key_as_long_as_the_database_column_is_stored() throws Exception {
    recruitmentExists();
    String longest = "t".repeat(64);
    when(frozenColumnRepository.findByTableKeyAndRecruitmentId(longest, 7L))
        .thenReturn(Optional.empty());

    mockMvc
        .perform(
            put("/api/admin/frozencolumn?recruitmentId=7&columnId=lastName&tableKey=" + longest)
                .with(csrf()))
        .andExpect(status().isOk());

    ArgumentCaptor<FrozenColumn> saved = ArgumentCaptor.forClass(FrozenColumn.class);
    verify(frozenColumnRepository).save(saved.capture());
    assertEquals(longest, saved.getValue().getTableKey());
  }

  // ---- DELETE ----

  @Test
  public void logged_out_users_cannot_unfreeze() throws Exception {
    mockMvc.perform(delete(URL).with(csrf())).andExpect(status().is(403));
    verify(frozenColumnRepository, never()).delete(any());
  }

  @WithMockUser(roles = {"INSTRUCTOR"})
  @Test
  public void instructors_cannot_unfreeze() throws Exception {
    mockMvc.perform(delete(URL).with(csrf())).andExpect(status().is(403));
    verify(frozenColumnRepository, never()).delete(any());
  }

  @WithMockUser(roles = {"USER"})
  @Test
  public void ordinary_users_cannot_unfreeze() throws Exception {
    mockMvc.perform(delete(URL).with(csrf())).andExpect(status().is(403));
    verify(frozenColumnRepository, never()).delete(any());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void unfreezing_deletes_the_row() throws Exception {
    recruitmentExists();
    FrozenColumn existing = frozen(5L, "lastName");
    when(frozenColumnRepository.findByTableKeyAndRecruitmentId(TABLE, 7L))
        .thenReturn(Optional.of(existing));

    MvcResult response =
        mockMvc.perform(delete(URL).with(csrf())).andExpect(status().isOk()).andReturn();

    verify(frozenColumnRepository).delete(existing);
    verify(frozenColumnRepository, never()).save(any());
    assertEquals(NOTHING_FROZEN, response.getResponse().getContentAsString());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void unfreezing_a_table_with_nothing_frozen_changes_nothing() throws Exception {
    recruitmentExists();
    nothingIsFrozen();

    MvcResult response =
        mockMvc.perform(delete(URL).with(csrf())).andExpect(status().isOk()).andReturn();

    verify(frozenColumnRepository, never()).delete(any());
    verify(frozenColumnRepository, never()).save(any());
    assertEquals(NOTHING_FROZEN, response.getResponse().getContentAsString());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void unfreezing_a_table_of_an_unknown_recruitment_is_a_404() throws Exception {
    when(recruitmentRepository.findById(7L)).thenReturn(Optional.empty());

    MvcResult response =
        mockMvc.perform(delete(URL).with(csrf())).andExpect(status().isNotFound()).andReturn();

    assertEquals("Recruitment with id 7 not found", responseToJson(response).get("message"));
    verify(frozenColumnRepository, never()).findByTableKeyAndRecruitmentId(any(), any());
    verify(frozenColumnRepository, never()).delete(any());
  }
}
