package edu.ucsb.cs.taapply.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.ucsb.cs.taapply.ControllerTestCase;
import edu.ucsb.cs.taapply.entity.Recruitment;
import edu.ucsb.cs.taapply.enums.RecruitmentType;
import edu.ucsb.cs.taapply.models.ApplicantResultDto;
import edu.ucsb.cs.taapply.repository.RecruitmentRepository;
import edu.ucsb.cs.taapply.repository.UserRepository;
import edu.ucsb.cs.taapply.services.ApplicantResultsService;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MvcResult;

/** Issue #609: an applicant's released results, and the admin's preview, over a mocked service. */
@WebMvcTest(controllers = ApplicantResultsController.class)
@Import(edu.ucsb.cs.taapply.testconfig.TestConfig.class)
public class ApplicantResultsControllerTests extends ControllerTestCase {

  @MockitoBean ApplicantResultsService applicantResultsService;
  @MockitoBean RecruitmentRepository recruitmentRepository;
  @MockitoBean UserRepository userRepository;

  private static final String GRAD_EMAIL = "grad@example.org";
  private static final String PREVIEW = "/api/admin/recruitments/7/results/preview";

  private static final ApplicantResultDto NO_OFFER =
      new ApplicantResultDto(
          7L,
          "20264",
          RecruitmentType.TA,
          5L,
          LocalDateTime.of(2026, 12, 1, 10, 15),
          false,
          null,
          null);

  @Test
  public void logged_out_users_are_refused() throws Exception {
    mockMvc.perform(get("/api/results/mine")).andExpect(status().is(403));
    mockMvc.perform(get(PREVIEW)).andExpect(status().is(403));
    verify(applicantResultsService, never()).mine(any());
    verify(applicantResultsService, never()).preview(any());
  }

  @WithMockUser(
      username = "grad",
      roles = {"USER"})
  @Test
  public void mine_is_the_current_users_results() throws Exception {
    when(applicantResultsService.mine(GRAD_EMAIL)).thenReturn(List.of(NO_OFFER));

    MvcResult response =
        mockMvc.perform(get("/api/results/mine")).andExpect(status().isOk()).andReturn();

    assertEquals(
        mapper.writeValueAsString(List.of(NO_OFFER)), response.getResponse().getContentAsString());
  }

  @WithMockUser(roles = {"USER", "INSTRUCTOR"})
  @Test
  public void only_admins_see_the_preview() throws Exception {
    mockMvc.perform(get(PREVIEW)).andExpect(status().is(403));
    verify(applicantResultsService, never()).preview(any());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void the_preview_is_the_services_for_the_recruitment() throws Exception {
    Recruitment recruitment = Recruitment.builder().id(7L).type(RecruitmentType.TA).build();
    ApplicantResultsService.Preview preview =
        new ApplicantResultsService.Preview(
            7L,
            RecruitmentType.TA,
            false,
            null,
            0,
            1,
            null,
            new ApplicantResultsService.Example("Chris Gaucho", "cgaucho@ucsb.edu", NO_OFFER),
            "Wait",
            null);
    when(recruitmentRepository.findById(7L)).thenReturn(Optional.of(recruitment));
    when(applicantResultsService.preview(recruitment)).thenReturn(preview);

    MvcResult response = mockMvc.perform(get(PREVIEW)).andExpect(status().isOk()).andReturn();

    assertEquals(mapper.writeValueAsString(preview), response.getResponse().getContentAsString());
  }

  @WithMockUser(roles = {"ADMIN"})
  @Test
  public void the_preview_of_an_unknown_recruitment_is_a_404() throws Exception {
    when(recruitmentRepository.findById(7L)).thenReturn(Optional.empty());

    MvcResult response = mockMvc.perform(get(PREVIEW)).andExpect(status().isNotFound()).andReturn();

    Map<String, Object> json = responseToJson(response);
    assertEquals("EntityNotFoundException", json.get("type"));
    assertEquals("Recruitment with id 7 not found", json.get("message"));
    verify(applicantResultsService, never()).preview(any());
  }
}
