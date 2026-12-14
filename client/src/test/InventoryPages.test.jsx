import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/apiClient", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn() }
}));

import { apiClient } from "../services/apiClient";
import { InventoryDashboardPage } from "../features/inventory/InventoryDashboardPage";
import { InventoryUnitsPage } from "../features/inventory/InventoryUnitsPage";
import { RegisterBloodUnitPage } from "../features/inventory/RegisterBloodUnitPage";
import { InventoryUnitDetailPage } from "../features/inventory/InventoryUnitDetailPage";
import { InventoryAlertsPage } from "../features/inventory/InventoryAlertsPage";
import { InventoryHistoryPage } from "../features/inventory/InventoryHistoryPage";

const summary = {
  totals: { total: 4, available: 2, reserved: 1, issued: 1, expired: 0, discarded: 0 },
  byBloodGroup: [{ _id: "O+", count: 2 }],
  byComponent: [{ _id: "PLATELETS", count: 2 }],
  lowStock: [{ bloodGroup: "A+", component: "WHOLE_BLOOD", count: 0, threshold: 5 }],
  expiringUnits: [],
  thresholds: { lowStockUnits: 5, expiryWarningDays: 30 }
};
const unit = {
  _id: "unit-1",
  unitId: "UNIT-001",
  status: "AVAILABLE",
  bloodGroup: "O+",
  component: "PACKED_RED_CELLS",
  collectionDate: "2026-12-01",
  expiryDate: "2027-01-01",
  storageLocation: "Fridge A",
  donor: { fullName: "Synthetic Donor", donorId: "SYN-001" },
  donation: { donationId: "DON-001" },
  history: [{ _id: "history-1", fromStatus: null, toStatus: "AVAILABLE", changedAt: "2026-12-01", reason: "Registered", changedBy: { name: "Staff" } }]
};

function inventoryList(items = [unit]) {
  return { data: { data: { items, pagination: { page: 1, limit: 20, total: items.length, pages: 1 } } } };
}

describe("inventory pages", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    apiClient.get.mockImplementation((path) => {
      if (path === "/inventory/summary") return Promise.resolve({ data: { data: summary } });
      if (path === "/inventory") return Promise.resolve(inventoryList());
      if (path === "/screenings/donations") return Promise.resolve({ data: { data: { items: [{ _id: "donation-1", donationId: "DON-001", donationDate: "2026-12-01", donor: { fullName: "Synthetic Donor", bloodGroup: "O+" } }] } } });
      return Promise.resolve({ data: { data: unit } });
    });
    apiClient.post.mockResolvedValue({ data: { data: unit } });
    apiClient.patch.mockResolvedValue({ data: { data: unit } });
  });

  it("renders backend stock totals and configured thresholds", async () => {
    render(<MemoryRouter><InventoryDashboardPage /></MemoryRouter>);
    expect(await screen.findByText("Inventory dashboard")).toBeInTheDocument();
    expect(screen.getByText("2", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByText(/low stock below 5 units/)).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith("/inventory/summary");
  });

  it("searches inventory using backend filters", async () => {
    render(<MemoryRouter><InventoryUnitsPage /></MemoryRouter>);
    await screen.findByText("UNIT-001");
    fireEvent.change(screen.getByLabelText("Search unit ID"), { target: { value: "UNIT-001" } });

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenLastCalledWith("/inventory", {
        params: { search: "UNIT-001", bloodGroup: "", component: "", status: "", expiry: "", page: 1, limit: 20 }
      });
    });
  });

  it("registers a unit against a real donation record", async () => {
    render(
      <MemoryRouter initialEntries={["/inventory/new"]}>
        <Routes>
          <Route path="/inventory/new" element={<RegisterBloodUnitPage />} />
          <Route path="/inventory/units/:id" element={<p>Unit details opened</p>} />
        </Routes>
      </MemoryRouter>
    );
    await screen.findByRole("option", { name: /DON-001/ });
    fireEvent.change(screen.getByLabelText("Recorded donation"), { target: { value: "donation-1" } });
    fireEvent.change(screen.getByLabelText("Unit ID"), { target: { value: "UNIT-002" } });
    fireEvent.change(screen.getByLabelText("Component"), { target: { value: "PLATELETS" } });
    fireEvent.change(screen.getByLabelText("Collection date"), { target: { value: "2026-12-01" } });
    fireEvent.change(screen.getByLabelText("Expiry date"), { target: { value: "2027-01-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Register unit" }));

    await screen.findByText("Unit details opened");
    expect(apiClient.post).toHaveBeenCalledWith("/inventory", expect.objectContaining({
      donationId: "donation-1",
      unitId: "UNIT-002",
      component: "PLATELETS"
    }));
  });

  it("confirms status transitions and shows recorded history", async () => {
    vi.stubGlobal("confirm", vi.fn(() => true));
    render(
      <MemoryRouter initialEntries={["/inventory/units/unit-1"]}>
        <Routes><Route path="/inventory/units/:id" element={<InventoryUnitDetailPage />} /></Routes>
      </MemoryRouter>
    );
    await screen.findByText("Unit UNIT-001");
    expect(screen.getByText(/Created → AVAILABLE/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Change status"), { target: { value: "RESERVED" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm status change" }));

    await screen.findByText("Unit status changed to RESERVED.");
    expect(window.confirm).toHaveBeenCalled();
    expect(apiClient.post).toHaveBeenCalledWith("/inventory/unit-1/status", { status: "RESERVED", reason: "" });
    vi.unstubAllGlobals();
  });

  it("loads real expired and expiry-warning alerts", async () => {
    apiClient.get.mockImplementation((path) => {
      if (path === "/inventory/summary") return Promise.resolve({ data: { data: summary } });
      return Promise.resolve(inventoryList([{ ...unit, status: "EXPIRED" }]));
    });
    render(<MemoryRouter><InventoryAlertsPage /></MemoryRouter>);
    expect(await screen.findByText("Inventory alerts")).toBeInTheDocument();
    expect(screen.getByText("No units in the warning window.")).toBeInTheDocument();
    expect(screen.getByText("UNIT-001")).toBeInTheDocument();
  });

  it("loads persistent inventory history for a selected unit", async () => {
    apiClient.get.mockImplementation((path) => {
      if (path === "/inventory") return Promise.resolve(inventoryList());
      if (path === "/inventory/unit-1/history") return Promise.resolve({ data: { data: { unitId: "UNIT-001", items: unit.history } } });
      return Promise.resolve({ data: { data: summary } });
    });
    render(<MemoryRouter><InventoryHistoryPage /></MemoryRouter>);
    await screen.findByRole("option", { name: /UNIT-001/ });
    fireEvent.change(screen.getByLabelText("Select blood unit"), { target: { value: "unit-1" } });

    expect(await screen.findByText("History for UNIT-001")).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith("/inventory/unit-1/history");
  });
});
