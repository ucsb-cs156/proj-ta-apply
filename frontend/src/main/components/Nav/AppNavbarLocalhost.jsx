import { Container, Nav, Navbar } from "react-bootstrap";

export default function AppNavbarLocalhost({ url }) {
  return (
    <>
      <Navbar
        as="div"
        role={null}
        expand="sm"
        bg="warning"
        sticky="top"
        data-testid="AppNavbarLocalhost"
      >
        <Container>
          <Navbar.Brand href="http://localhost:8080">Warning</Navbar.Brand>

          <Navbar.Toggle />

          <Navbar.Collapse className="justify-content-between">
            <Nav className="mr-auto text-center">
              <Nav.Item className="text-center">
                <p data-testid="AppNavbarLocalhost-message1">
                  Running on <code className="text-dark">{url}</code> with no
                  backend.
                </p>
                <p data-testid="AppNavbarLocalhost-message2">
                  You probably want{" "}
                  <a className="text-dark" href="http://localhost:8080">
                    http://localhost:8080
                  </a>{" "}
                  instead.
                </p>
              </Nav.Item>
            </Nav>
          </Navbar.Collapse>
        </Container>
      </Navbar>
    </>
  );
}
