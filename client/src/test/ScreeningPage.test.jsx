import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/apiClient", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn() }
}));

import { apiClient } from "../services/apiClient";
import { ScreeningPage } from "../features/screening/ScreeningPage";
import { ScreeningDetailPage } from "../features/screening/ScreeningDetailPage";

const donor = { _id: "donor-1", donorId: "SYN-001", fullName: "Synthetic Donor", bloodGroup: "O+" };
const screening = {
  _id: "screening-1",
  screeningId: "SCR-001",
  status: "PENDING",
  donor: { ...donor, _id: "donor-1" },
  notes: ""
};

describe("screening pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiClient.get.mockImplementation((path) => {
      if (path === "/donors") return Promise.resolve({ data: { data: { items: [donor] } } });
      if (path === "/screenings") return Promise.resolve({ data: { data: { items: [screening] } } });
      return Promise.resolve({ data: { data: screening } });
    });
    apiClient.post.mockResolvedValue({ data: { data: { ...screening, screeningId: "SCR-NEW" } } });
    apiClient.patch.mockResolvedValue({ data: { data: { ...screening, status: "IN_PROGRESS" } } });
  });

  it("creates screening records for a selected donor", async () => {
    render(<MemoryRouter><ScreeningPage /></MemoryRouter>);
    await screen.findByText("SCR-001");

    fireEvent.change(screen.getByLabelText("Donor"), { target: { value: "donor-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create screening" }));

    await screen.findByText("Screening SCR-NEW created.");
    expect(apiClient.post).toHaveBeenCalledWith("/screenings", { donorId: "donor-1" });
  });

  it("requires an explicit authorized staff review action", async () => {
    render(
      <MemoryRouter initialEntries={["/screenings/screening-1"]}>
        <Routes><Route path="/screenings/:id" element={<ScreeningDetailPage />} /></Routes>
      </MemoryRouter>
    );
    await screen.findByText(/Status: PENDING/);
    fireEvent.change(screen.getByLabelText("Qualified staff review notes"), { target: { value: "Reviewed by qualified staff" } });
    fireEvent.click(screen.getByRole("button", { name: "Approve screening" }));

    await screen.findByText("Screening approved by staff.");
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith("/screenings/screening-1/review", {
        decision: "APPROVED",
        notes: "Reviewed by qualified staff"
      });
    });
  });

  it("shows a persisted donation instead of offering a duplicate action", async () => {
    apiClient.get.mockResolvedValue({
      data: {
        data: {
          ...screening,
          status: "APPROVED",
          donation: { donationId: "DON-001", donationDate: "2026-12-14T00:00:00.000Z" }
        }
      }
    });
    render(
      <MemoryRouter initialEntries={["/screenings/screening-1"]}>
        <Routes><Route path="/screenings/:id" element={<ScreeningDetailPage />} /></Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/DON-001 recorded on/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Record donation" })).not.toBeInTheDocument();
  });
});
