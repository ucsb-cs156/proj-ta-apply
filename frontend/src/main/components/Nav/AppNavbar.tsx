import { Link } from "react-router";
import { hasRole, type CurrentUser } from "main/utils/currentUser";
import type { SystemInfo } from "main/utils/systemInfo";
import { Container, Nav, Navbar, NavDropdown } from "react-bootstrap";
import GoogleLogin from "main/components/Nav/GoogleLogin";
import AppNavbarLocalhost from "main/components/Nav/AppNavbarLocalhost";

export default function AppNavbar({
  currentUser,
  systemInfo,
  doLogout,
  currentUrl = window.location.href,
}: {
  currentUser: CurrentUser;
  systemInfo?: SystemInfo;
  doLogout: () => void;
  currentUrl?: string;
}): React.JSX.Element {
  const handleLogin = () => {
    window.location.href =
      systemInfo?.oauthLogin ?? "/oauth2/authorization/google";
  };

  return (
    <>
      {(currentUrl.startsWith("http://localhost:3000") ||
        currentUrl.startsWith("http://127.0.0.1:3000")) && (
        <AppNavbarLocalhost url={currentUrl} />
      )}
      <Navbar
        aria-label="Main"
        expand="md"
        sticky="top"
        data-testid="AppNavbar"
        className="AppNavbar"
      >
        <Container>
          <Navbar.Brand as={Link} to="/">
            TA Apply
          </Navbar.Brand>

          <Navbar.Toggle />

          <Navbar.Collapse className="justify-content-between">
            <Nav className="mr-auto">
              {systemInfo?.showSwaggerUILink && (
                <>
                  <Nav.Link href="/swagger-ui/index.html">Swagger</Nav.Link>
                </>
              )}
              {systemInfo?.springH2ConsoleEnabled && (
                <>
                  <Nav.Link href="/h2-console">H2Console</Nav.Link>
                </>
              )}
              {hasRole(currentUser, "ROLE_ADMIN") && (
                <NavDropdown
                  title="Admin"
                  id="appnavbar-admin-dropdown"
                  data-testid="appnavbar-admin-dropdown"
                >
                  <NavDropdown.Item as={Link} to="/admin/users">
                    Users
                  </NavDropdown.Item>
                  <NavDropdown.Item as={Link} to="/admin/admins">
                    Admins
                  </NavDropdown.Item>
                  <NavDropdown.Item as={Link} to="/admin/instructors">
                    Instructors
                  </NavDropdown.Item>
                  <NavDropdown.Item as={Link} to="/admin/hiringStaff">
                    Hiring Staff
                  </NavDropdown.Item>
                  <NavDropdown.Item as={Link} to="/admin/fundingSources">
                    Funding Sources
                  </NavDropdown.Item>
                  <NavDropdown.Item as={Link} to="/admin/courses">
                    Courses
                  </NavDropdown.Item>
                  <NavDropdown.Item as={Link} to="/admin/quarters">
                    Quarters
                  </NavDropdown.Item>
                  <NavDropdown.Item as={Link} to="/admin/budget/selectQuarter">
                    Budget for Quarter
                  </NavDropdown.Item>
                  <NavDropdown.Item as={Link} to="/admin/settings/ta">
                    TA App Settings
                  </NavDropdown.Item>
                  <NavDropdown.Item as={Link} to="/admin/settings/ula">
                    ULA App Settings
                  </NavDropdown.Item>
                  <NavDropdown.Item
                    as={Link}
                    to="/admin/instructorFeedbackSettings"
                  >
                    Instructor Feedback Settings
                  </NavDropdown.Item>
                  <NavDropdown.Item as={Link} to="/admin/legacy-ta-application">
                    Legacy TA Application
                  </NavDropdown.Item>
                  <NavDropdown.Item as={Link} to="/admin/audittrail">
                    Audit Trail
                  </NavDropdown.Item>
                </NavDropdown>
              )}
              {hasRole(currentUser, "ROLE_ADMIN") && (
                <NavDropdown
                  title="Developer"
                  id="appnavbar-developer-dropdown"
                  data-testid="appnavbar-developer-dropdown"
                >
                  <NavDropdown.Item as={Link} to="/admin/jobs">
                    Jobs
                  </NavDropdown.Item>
                  <NavDropdown.Item as={Link} to="/admin/developer">
                    Developer Info
                  </NavDropdown.Item>
                  {systemInfo?.enableDeveloperMode && (
                    <NavDropdown.Item as={Link} to="/admin/developer-mode">
                      Developer Mode
                    </NavDropdown.Item>
                  )}
                </NavDropdown>
              )}
            </Nav>
            <Nav className="ml-auto">
              <GoogleLogin
                currentUser={currentUser}
                handleLogin={handleLogin}
                doLogout={doLogout}
              />
            </Nav>
          </Navbar.Collapse>
        </Container>
      </Navbar>
    </>
  );
}
