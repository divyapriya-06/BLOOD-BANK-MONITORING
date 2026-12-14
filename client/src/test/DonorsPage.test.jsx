import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/apiClient", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn() }
}));

import { apiClient } from "../services/apiClient";
import { DonorsPage } from "../features/donors/DonorsPage";
import { DonorRegistrationPage } from "../features/donors/DonorRegistrationPage";
import { DonorDetailPage } from "../features/donors/DonorDetailPage";

const donor = {
  _id: "donor-1",
  donorId: "SYN-001",
  fullName: "Synthetic Donor",
  age: 24,
  contactNumber: "555-0101",
  bloodGroup: "O+",
  status: "ACTIVE"
};

function listResponse(items = [donor]) {
  return { data: { data: { items, pagination: { page: 1, limit: 20, total: items.length, pages: 1 } } } };
}

describe("donor pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiClient.get.mockResolvedValue(listResponse());
    apiClient.post.mockResolvedValue({ data: { data: donor } });
    apiClient.patch.mockResolvedValue({ data: { data: { ...donor, contactNumber: "555-0199" } } });
  });

  it("searches and renders backend donor records", async () => {
    render(<MemoryRouter><DonorsPage /></MemoryRouter>);
    await screen.findByText("Synthetic Donor");
    fireEvent.change(screen.getByLabelText("Search donors"), { target: { value: "SYN-001" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenLastCalledWith("/donors", {
        params: { search: "SYN-001", bloodGroup: "", page: 1, limit: 20 }
      });
    });
    expect(screen.getByRole("link", { name: "View" })).toHaveAttribute("href", "/donors/donor-1");
  });

  it("registers synthetic donor details through the API", async () => {
    render(
      <MemoryRouter initialEntries={["/donors/new"]}>
        <Routes>
          <Route path="/donors/new" element={<DonorRegistrationPage />} />
          <Route path="/donors/:id" element={<p>Donor profile opened</p>} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText("Donor ID"), { target: { value: "SYN-002" } });
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Synthetic New Donor" } });
    fireEvent.change(screen.getByLabelText("Age"), { target: { value: "30" } });
    fireEvent.change(screen.getByLabelText("Contact number"), { target: { value: "555-0102" } });
    fireEvent.change(screen.getByLabelText("Blood group"), { target: { value: "A+" } });
    fireEvent.click(screen.getByRole("button", { name: "Register donor" }));

    await screen.findByText("Donor profile opened");
    expect(apiClient.post).toHaveBeenCalledWith("/donors", {
      donorId: "SYN-002",
      fullName: "Synthetic New Donor",
      age: 30,
      contactNumber: "555-0102",
      bloodGroup: "A+"
    });
  });

  it("loads and updates a donor profile", async () => {
    apiClient.get.mockResolvedValueOnce({ data: { data: donor } });
    apiClient.get.mockResolvedValueOnce({ data: { data: { screenings: [], donations: [] } } });
    render(
      <MemoryRouter initialEntries={["/donors/donor-1"]}>
        <Routes><Route path="/donors/:id" element={<DonorDetailPage />} /></Routes>
      </MemoryRouter>
    );

    await screen.findByText("Synthetic Donor");
    fireEvent.change(screen.getByLabelText("Contact number"), { target: { value: "555-0199" } });
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));

    await screen.findByText("Donor profile updated.");
    expect(apiClient.patch).toHaveBeenCalledWith("/donors/donor-1", {
      contactNumber: "555-0199",
      status: "ACTIVE"
    });
    expect(await screen.findByText("No recorded donations.")).toBeInTheDocument();
  });
});
