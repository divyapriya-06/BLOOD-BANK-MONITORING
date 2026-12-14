import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/apiClient", () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));

import App from "../App";
import { apiClient } from "../services/apiClient";

const userByRole = {
  ADMIN: { id: "admin-1", name: "Synthetic Admin", role: "ADMIN" },
  BLOOD_BANK_STAFF: { id: "staff-1", name: "Synthetic Staff", role: "BLOOD_BANK_STAFF" },
  DEPARTMENT_STAFF: { id: "department-1", name: "Synthetic Department User", role: "DEPARTMENT_STAFF" }
};

function setSession(role) {
  localStorage.setItem("blood_bank_user", JSON.stringify(userByRole[role]));
  localStorage.setItem("blood_bank_token", "synthetic-token");
}

describe("role-protected application routes", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    apiClient.get.mockImplementation((path) => {
      if (path === "/analytics/admin/dashboard") return Promise.resolve({ data: { data: {
        totals: { donors: 0, inventoryUnits: 0, available: 0, reserved: 0, issued: 0, requests: { pending: 0, approved: 0, rejected: 0, fulfilled: 0 } },
        requestsByDepartment: [], recentActivity: []
      } } });
      if (path === "/analytics/staff/dashboard") return Promise.resolve({ data: { data: {
        donorRegistrations: 0, pendingScreeningReviews: 0, screenings: { pending: 0, in_progress: 0, approved: 0, rejected: 0 },
        availableInventory: 0, expiringUnits: 0, lowStock: [], pendingDepartmentRequests: 0,
        thresholds: { lowStockUnits: 5, expiryWarningDays: 30 }
      } } });
      if (path === "/analytics/department/dashboard") return Promise.resolve({ data: { data: {
        totals: { requests: 0, pending: 0, approved: 0, rejected: 0, partiallyFulfilled: 0, fulfilled: 0 }, recentActivity: []
      } } });
      return Promise.resolve({ data: { data: { items: [], pagination: { page: 1, limit: 20, total: 0, pages: 0 } } } });
    });
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("redirects an administrator away from staff routes and hides staff navigation", async () => {
    setSession("ADMIN");
    render(<MemoryRouter initialEntries={["/donors"]}><App /></MemoryRouter>);
    expect(await screen.findByText("Administrator dashboard")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Donors" })).not.toBeInTheDocument();
    await waitFor(() => expect(apiClient.get).toHaveBeenCalledWith("/analytics/admin/dashboard", { params: {} }));
  });

  it("redirects staff away from admin routes while keeping operational navigation", async () => {
    setSession("BLOOD_BANK_STAFF");
    render(<MemoryRouter initialEntries={["/users"]}><App /></MemoryRouter>);
    expect(await screen.findByText("Blood bank staff dashboard")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Donors" })).toHaveAttribute("href", "/donors");
    expect(screen.getByRole("link", { name: "Blood requests" })).toHaveAttribute("href", "/staff/requests");
    expect(screen.queryByRole("link", { name: "Users" })).not.toBeInTheDocument();
  });

  it("keeps department navigation scoped to own requests and loads only its request report", async () => {
    setSession("DEPARTMENT_STAFF");
    render(<MemoryRouter initialEntries={["/reports"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Operational reports" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "My department requests" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Donors" })).not.toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith("/analytics/reports/requests", { params: { page: 1, limit: 20 } });
  });
});
