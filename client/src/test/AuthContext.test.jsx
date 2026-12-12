import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/apiClient", () => ({ apiClient: { post: vi.fn() } }));

import { AuthProvider, useAuth } from "../app/AuthContext";
import { apiClient } from "../services/apiClient";

function LogoutProbe() {
  const { user, logout } = useAuth();
  const [logoutFailed, setLogoutFailed] = useState(false);

  async function submitLogout() {
    try {
      await logout();
    } catch {
      setLogoutFailed(true);
    }
  }

  return (
    <>
      <button onClick={submitLogout}>Logout</button>
      <span>{user ? "signed in" : "signed out"}</span>
      {logoutFailed && <span role="alert">Logout failed</span>}
    </>
  );
}

describe("AuthContext logout", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("blood_bank_token", "active-token");
    localStorage.setItem("blood_bank_user", JSON.stringify({ id: "user-1", role: "ADMIN" }));
    vi.clearAllMocks();
  });

  it("clears local credentials after the server revokes the token", async () => {
    apiClient.post.mockResolvedValue({ data: { success: true } });
    render(<AuthProvider><LogoutProbe /></AuthProvider>);

    fireEvent.click(screen.getByRole("button", { name: "Logout" }));

    await waitFor(() => expect(screen.getByText("signed out")).toBeInTheDocument());
    expect(apiClient.post).toHaveBeenCalledWith("/auth/logout");
    expect(localStorage.getItem("blood_bank_token")).toBeNull();
    expect(localStorage.getItem("blood_bank_user")).toBeNull();
  });

  it("clears local credentials when the token is already invalid", async () => {
    apiClient.post.mockRejectedValue({ response: { status: 401 } });
    render(<AuthProvider><LogoutProbe /></AuthProvider>);

    fireEvent.click(screen.getByRole("button", { name: "Logout" }));

    await waitFor(() => expect(screen.getByText("signed out")).toBeInTheDocument());
    expect(localStorage.getItem("blood_bank_token")).toBeNull();
  });

  it("retains credentials and reports an unavailable server so logout can be retried", async () => {
    apiClient.post.mockRejectedValue(new Error("network unavailable"));
    render(<AuthProvider><LogoutProbe /></AuthProvider>);

    fireEvent.click(screen.getByRole("button", { name: "Logout" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Logout failed");
    expect(screen.getByText("signed in")).toBeInTheDocument();
    expect(localStorage.getItem("blood_bank_token")).toBe("active-token");
  });
});
