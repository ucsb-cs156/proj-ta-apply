package edu.ucsb.cs.taapply.services;

import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import edu.ucsb.cs.taapply.entity.User;
import edu.ucsb.cs.taapply.model.CurrentUser;
import edu.ucsb.cs.taapply.repository.UserRepository;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;

/**
 * Who is signed in, as the rest of the app sees it. The security context is set directly and the
 * repository and services are mocks, so no Spring context is needed (issue #466).
 */
@ExtendWith(MockitoExtension.class)
class CurrentUserServiceImplTests {

  private static final String EMAIL = "cgaucho@ucsb.edu";

  private static final List<GrantedAuthority> ROLES =
      List.of(new SimpleGrantedAuthority("ROLE_USER"), new SimpleGrantedAuthority("ROLE_ADMIN"));

  private static final User USER =
      User.builder().id(7L).email(EMAIL).givenName("Chris").familyName("Gaucho").build();

  @Mock UserRepository userRepository;
  @Mock GrantedAuthoritiesService grantedAuthoritiesService;
  @Mock GoogleSignInService googleSignInService;
  @InjectMocks CurrentUserServiceImpl currentUserService;

  @AfterEach
  void clearContext() {
    SecurityContextHolder.clearContext();
  }

  /** Signs in as a Google user, as the OAuth2 login does, and returns that user's principal. */
  private static DefaultOidcUser signInWithGoogle() {
    OidcIdToken idToken =
        new OidcIdToken(
            "token",
            Instant.now(),
            Instant.now().plusSeconds(60),
            Map.of("sub", "123", "email", EMAIL));
    DefaultOidcUser oidcUser = new DefaultOidcUser(ROLES, idToken);
    SecurityContextHolder.getContext()
        .setAuthentication(new OAuth2AuthenticationToken(oidcUser, ROLES, "google"));
    return oidcUser;
  }

  // ---- getUser ----

  /**
   * Outside a request, such as on the thread of the nightly scheduled refresh (issue #464), there
   * is no authentication at all. That means no user, not an error: the job service asks for the
   * user when it records a job, and an exception there kept the nightly refresh off the Jobs page.
   */
  @Test
  void with_no_authentication_there_is_no_user() {
    SecurityContextHolder.clearContext();

    assertNull(currentUserService.getUser());
    verifyNoInteractions(userRepository, googleSignInService);
  }

  @Test
  void an_authentication_that_is_not_a_google_sign_in_gives_no_user() {
    SecurityContextHolder.getContext()
        .setAuthentication(new UsernamePasswordAuthenticationToken(EMAIL, "password", ROLES));

    assertNull(currentUserService.getUser());
    verifyNoInteractions(userRepository, googleSignInService);
  }

  @Test
  void a_google_user_already_on_file_is_that_user_and_is_not_signed_in_again() {
    signInWithGoogle();
    when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(USER));

    assertSame(USER, currentUserService.getUser());
    verify(googleSignInService, never()).signInUser(any());
  }

  @Test
  void a_google_user_not_yet_on_file_is_signed_in_and_then_looked_up_again() {
    DefaultOidcUser oidcUser = signInWithGoogle();
    when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.empty(), Optional.of(USER));

    assertSame(USER, currentUserService.getUser());

    InOrder order = inOrder(userRepository, googleSignInService);
    order.verify(userRepository).findByEmail(EMAIL);
    order.verify(googleSignInService).signInUser(oidcUser);
    order.verify(userRepository).findByEmail(EMAIL);
  }

  // ---- getCurrentUser ----

  @Test
  void the_current_user_is_the_signed_in_user_with_their_roles() {
    signInWithGoogle();
    when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(USER));
    doReturn(ROLES).when(grantedAuthoritiesService).getGrantedAuthorities();

    CurrentUser currentUser = currentUserService.getCurrentUser();

    assertSame(USER, currentUser.getUser());
    assertSame(ROLES, currentUser.getRoles());
  }

  // ---- getRoles ----

  @Test
  void the_roles_are_the_granted_authorities() {
    doReturn(ROLES).when(grantedAuthoritiesService).getGrantedAuthorities();

    assertSame(ROLES, currentUserService.getRoles());
  }
}
