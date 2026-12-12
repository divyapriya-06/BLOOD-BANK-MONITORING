import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "../app/AuthContext";
import { LoginPage } from "../features/auth/LoginPage";

describe("LoginPage", () => {
  it("renders login controls", () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );
    expect(screen.getByRole("heading", { name: "Hospital Blood Bank" })).toBeInTheDocument();
    expect(screen.getByLabelText("User identifier")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
  });
});
