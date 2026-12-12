import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/apiClient", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn() }
}));

import { apiClient } from "../services/apiClient";
import { UsersPage } from "../features/users/UsersPage";

describe("UsersPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiClient.get.mockResolvedValue({
      data: { data: [{ id: "user-1", name: "Synthetic Staff", identifier: "staff-1", role: "BLOOD_BANK_STAFF", active: true }] }
    });
    apiClient.post.mockResolvedValue({ data: { success: true } });
  });

  it("allows an administrator to reset a user's password", async () => {
    render(<UsersPage />);

    await screen.findByText("staff-1");
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));
    fireEvent.change(screen.getByLabelText("New password for staff-1"), { target: { value: "NewSecurePass123" } });
    fireEvent.click(screen.getByRole("button", { name: "Save password" }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith("/users/user-1/password-reset", { password: "NewSecurePass123" });
      expect(screen.getByRole("status")).toHaveTextContent("Password reset successfully.");
    });
  });
});
