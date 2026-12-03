import { render, screen } from "@testing-library/react";
import AppNavbarLocalhost from "../../../main/components/Nav/AppNavbarLocalhost";

describe("AppNavbarLocalhost tests", () => {
  test("renders correctly", async () => {
    render(<AppNavbarLocalhost url="http://localhost:3000" />);
    await screen.findByText(/Running on /);
    expect(
      screen.getByRole("link", { name: "http://localhost:8080" }),
    ).toHaveClass("text-dark");
    expect(
      screen.getByText("http://localhost:3000", { selector: "code" }),
    ).toHaveClass("text-dark");
  });
});
