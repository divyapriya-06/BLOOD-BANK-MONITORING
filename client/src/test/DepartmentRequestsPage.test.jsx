import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/apiClient", () => ({
  apiClient: { get: vi.fn(), post: vi.fn() }
}));

import { apiClient } from "../services/apiClient";
import { DepartmentRequestsPage } from "../features/requests/DepartmentRequestsPage";
import { DepartmentRequestDetailPage } from "../features/requests/DepartmentRequestDetailPage";

const bloodRequest = {
  _id: "request-1",
  requestRef: "REQ-SYNTHETIC",
  requestedBloodGroup: "O+",
  component: "PACKED_RED_CELLS",
  requestedQuantity: 2,
  urgency: "URGENT",
  clinicalReference: "Synthetic clinical reference",
  status: "PENDING",
  allocatedQuantity: 0,
  issuedQuantity: 0,
  createdAt: "2027-01-01T10:00:00.000Z",
  history: [{ _id: "event-1", action: "REQUEST_CREATED", at: "2027-01-01T10:00:00.000Z", actor: { name: "Synthetic Requester" } }]
};

function listResponse(items = [bloodRequest]) {
  return { data: { data: { items, pagination: { page: 1, limit: 20, total: items.length, pages: 1 } } } };
}

describe("department blood request pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiClient.get.mockImplementation((path) => path === "/requests/mine" ? Promise.resolve(listResponse()) : Promise.resolve({ data: { data: bloodRequest } }));
    apiClient.post.mockResolvedValue({ data: { data: bloodRequest } });
  });

  afterEach(cleanup);

  it("submits a validated request without allowing a client-selected department", async () => {
    render(<MemoryRouter><DepartmentRequestsPage /></MemoryRouter>);
    await screen.findByText("REQ-SYNTHETIC");
    fireEvent.change(screen.getByLabelText("Blood group"), { target: { value: "O+" } });
    fireEvent.change(screen.getByLabelText("Component"), { target: { value: "PACKED_RED_CELLS" } });
    fireEvent.change(screen.getByLabelText("Quantity"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Urgency"), { target: { value: "URGENT" } });
    fireEvent.change(screen.getByLabelText("Clinical reference"), { target: { value: "Synthetic clinical reference" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit request" }));

    await screen.findByText("Request REQ-SYNTHETIC submitted.");
    expect(apiClient.post).toHaveBeenCalledWith("/requests", {
      requestedBloodGroup: "O+",
      component: "PACKED_RED_CELLS",
      requestedQuantity: 2,
      urgency: "URGENT",
      clinicalReference: "Synthetic clinical reference"
    });
    expect(apiClient.post.mock.calls[0][1]).not.toHaveProperty("department");
  });

  it("loads department-scoped requests and applies status filters", async () => {
    render(<MemoryRouter><DepartmentRequestsPage /></MemoryRouter>);
    await screen.findByText("REQ-SYNTHETIC");
    fireEvent.change(screen.getByLabelText("Filter request status"), { target: { value: "PENDING" } });
    await waitFor(() => expect(apiClient.get).toHaveBeenLastCalledWith("/requests/mine", {
      params: { status: "PENDING", page: 1, limit: 20 }
    }));
  });

  it("shows status history and fulfillment in request details", async () => {
    render(
      <MemoryRouter initialEntries={["/department/requests/request-1"]}>
        <Routes><Route path="/department/requests/:id" element={<DepartmentRequestDetailPage />} /></Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText("Request REQ-SYNTHETIC")).toBeInTheDocument();
    expect(screen.getByText("REQUEST CREATED")).toBeInTheDocument();
    expect(screen.getByText(/0\s*\/\s*2/)).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith("/requests/mine/request-1");
  });
});
