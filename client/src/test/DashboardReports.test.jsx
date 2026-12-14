import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockUser } = vi.hoisted(() => ({ mockUser: { current: { role: "ADMIN", name: "Synthetic Admin" } } }));

vi.mock("../app/AuthContext", () => ({ useAuth: () => ({ user: mockUser.current }) }));
vi.mock("../services/apiClient", () => ({ apiClient: { get: vi.fn() } }));

import { apiClient } from "../services/apiClient";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { ReportsPage } from "../features/reports/ReportsPage";

const page = (items, pagination = { page: 1, limit: 20, total: items.length, pages: 1 }) => ({
  data: { data: { items, pagination } }
});

describe("role dashboards and operational reports", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser.current = { role: "ADMIN", name: "Synthetic Admin" };
    apiClient.get.mockImplementation((path) => {
      if (path === "/analytics/admin/dashboard") return Promise.resolve({ data: { data: {
        totals: { donors: 4, inventoryUnits: 8, available: 5, reserved: 1, issued: 2, requests: { pending: 2, approved: 3, rejected: 1, fulfilled: 2 } },
        requestsByDepartment: [{ _id: "department-1", name: "Synthetic ER", requests: 2, pending: 1, fulfilled: 1 }],
        recentActivity: []
      } } });
      if (path === "/analytics/staff/dashboard") return Promise.resolve({ data: { data: {
        donorRegistrations: 3, pendingScreeningReviews: 1, screenings: { pending: 1, in_progress: 0, approved: 2, rejected: 0 },
        availableInventory: 5, expiringUnits: 1, lowStock: [], pendingDepartmentRequests: 2,
        thresholds: { lowStockUnits: 5, expiryWarningDays: 30 }
      } } });
      if (path === "/analytics/department/dashboard") return Promise.resolve({ data: { data: {
        totals: { requests: 4, pending: 1, approved: 1, rejected: 0, partiallyFulfilled: 1, fulfilled: 1 }, recentActivity: []
      } } });
      if (path === "/analytics/reports/inventory") return Promise.resolve(page([
        { _id: "unit-1", unitId: "UNIT-REPORT", bloodGroup: "O+", component: "PACKED_RED_CELLS", status: "AVAILABLE", collectionDate: "2026-12-01", expiryDate: "2027-01-01", donationId: "DON-1" }
      ], { page: 1, limit: 20, total: 25, pages: 2 }));
      if (path === "/analytics/reports/requests") return Promise.resolve(page([]));
      return Promise.resolve(page([]));
    });
  });

  afterEach(cleanup);

  it("loads admin metrics and sends dashboard date filters", async () => {
    render(<MemoryRouter><DashboardPage /></MemoryRouter>);
    expect(await screen.findByText("Administrator dashboard")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("Requests by department")).toBeInTheDocument();
    expect(screen.getByText("Synthetic ER")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Dashboard start date"), { target: { value: "2026-12-01" } });
    fireEvent.change(screen.getByLabelText("Dashboard end date"), { target: { value: "2026-12-14" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply date range" }));
    await waitFor(() => expect(apiClient.get).toHaveBeenLastCalledWith("/analytics/admin/dashboard", {
      params: { startDate: "2026-12-01", endDate: "2026-12-14" }
    }));
  });

  it("selects staff and department dashboard APIs by signed-in role", async () => {
    mockUser.current = { role: "BLOOD_BANK_STAFF", name: "Synthetic Staff" };
    const { rerender } = render(<MemoryRouter><DashboardPage /></MemoryRouter>);
    expect(await screen.findByText("Blood bank staff dashboard")).toBeInTheDocument();
    expect(screen.getByText("Pending department requests")).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith("/analytics/staff/dashboard", { params: {} });

    mockUser.current = { role: "DEPARTMENT_STAFF", name: "Synthetic Department User" };
    rerender(<MemoryRouter><DashboardPage /></MemoryRouter>);
    expect(await screen.findByText("Department dashboard")).toBeInTheDocument();
    expect(screen.getByText("Partially fulfilled")).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenLastCalledWith("/analytics/department/dashboard", { params: {} });
  });

  it("loads filtered inventory reports and advances bounded pagination", async () => {
    render(<MemoryRouter><ReportsPage /></MemoryRouter>);
    expect(await screen.findByText("UNIT-REPORT")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Report search"), { target: { value: "UNIT-REPORT" } });
    fireEvent.change(screen.getByLabelText("Collection from"), { target: { value: "2026-12-01" } });
    fireEvent.change(screen.getByLabelText("Report blood group"), { target: { value: "O+" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
    await waitFor(() => expect(apiClient.get).toHaveBeenLastCalledWith("/analytics/reports/inventory", {
      params: { search: "UNIT-REPORT", collectionStartDate: "2026-12-01", bloodGroup: "O+", page: 1, limit: 20 }
    }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(apiClient.get).toHaveBeenLastCalledWith("/analytics/reports/inventory", {
      params: { search: "UNIT-REPORT", collectionStartDate: "2026-12-01", bloodGroup: "O+", page: 2, limit: 20 }
    }));
  });

  it("limits department users to their own request report and shows empty state", async () => {
    mockUser.current = { role: "DEPARTMENT_STAFF", name: "Synthetic Department User" };
    render(<MemoryRouter><ReportsPage /></MemoryRouter>);
    expect(await screen.findByText("No records match these filters.")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "My department requests" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Donation history" })).not.toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith("/analytics/reports/requests", { params: { page: 1, limit: 20 } });
  });

  it("shows dashboard and report API errors without leaving loading state", async () => {
    apiClient.get.mockRejectedValueOnce({ response: { data: { error: { message: "Dashboard service unavailable." } } } });
    const dashboard = render(<MemoryRouter><DashboardPage /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent("Dashboard service unavailable.");
    dashboard.unmount();

    apiClient.get.mockRejectedValueOnce({ response: { data: { error: { message: "Report service unavailable." } } } });
    render(<MemoryRouter><ReportsPage /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent("Report service unavailable.");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
