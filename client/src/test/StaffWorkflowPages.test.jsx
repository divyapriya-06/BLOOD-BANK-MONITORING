import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/apiClient", () => ({
  apiClient: { get: vi.fn(), post: vi.fn() }
}));

import { apiClient } from "../services/apiClient";
import {
  AdminRequestsOverviewPage,
  StaffAllocationsPage,
  StaffIssuesPage,
  StaffRequestDetailPage,
  StaffRequestsPage
} from "../features/requests/StaffWorkflowPages";

const requestRecord = {
  _id: "request-1",
  requestRef: "REQ-TEST",
  requestedBloodGroup: "O+",
  component: "PACKED_RED_CELLS",
  requestedQuantity: 2,
  urgency: "URGENT",
  clinicalReference: "Synthetic clinical reference",
  status: "PENDING",
  allocatedQuantity: 0,
  issuedQuantity: 0,
  department: { name: "Synthetic ER" },
  requestedBy: { name: "Synthetic requester" },
  history: [{ _id: "event-1", action: "REQUEST_CREATED", at: new Date().toISOString(), actor: { name: "Synthetic requester" } }]
};
const unit = { _id: "unit-1", unitId: "UNIT-TEST", bloodGroup: "O+", component: "PACKED_RED_CELLS", status: "AVAILABLE", expiryDate: "2027-01-01" };
const allocation = {
  _id: "allocation-1",
  allocationRef: "ALC-TEST",
  request: { _id: "request-1", requestRef: "REQ-TEST", department: { name: "Synthetic ER" } },
  units: [{ ...unit, status: "RESERVED" }],
  quantity: 1,
  status: "ACTIVE",
  issuedUnits: []
};
const issue = {
  _id: "issue-1",
  issueRef: "ISS-TEST",
  request: { requestRef: "REQ-TEST", department: { name: "Synthetic ER" } },
  allocation: { allocationRef: "ALC-TEST" },
  units: [{ ...unit, status: "ISSUED" }],
  authorizedBy: { name: "Synthetic clinician", credential: "SYN-001" },
  issueReference: "HOSP-TEST",
  compatibilityDecisionReference: "COMPAT-TEST",
  issuedAt: new Date().toISOString(),
  status: "ISSUED"
};
const paginated = (items) => ({ data: { data: { items, pagination: { page: 1, limit: 20, total: items.length, pages: 1 } } } });

describe("staff and admin request workflow pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("confirm", vi.fn(() => true));
    apiClient.get.mockImplementation((path) => {
      if (path === "/requests") return Promise.resolve(paginated([requestRecord]));
      if (path === "/requests/request-1") return Promise.resolve({ data: { data: requestRecord } });
      if (path === "/allocations") return Promise.resolve(paginated([allocation]));
      if (path === "/inventory") return Promise.resolve(paginated([unit]));
      if (path === "/issues") return Promise.resolve(paginated([issue]));
      return Promise.resolve({ data: { data: requestRecord } });
    });
    apiClient.post.mockResolvedValue({ data: { data: { ...allocation, status: "ISSUED" } } });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("searches and filters requests through the staff queue API", async () => {
    render(<MemoryRouter><StaffRequestsPage /></MemoryRouter>);
    await screen.findByText("REQ-TEST");
    fireEvent.change(screen.getByLabelText("Search request reference"), { target: { value: "REQ-TEST" } });
    fireEvent.change(screen.getByLabelText("Filter request status"), { target: { value: "APPROVED" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
    await waitFor(() => expect(apiClient.get).toHaveBeenLastCalledWith("/requests", {
      params: { search: "REQ-TEST", status: "APPROVED", urgency: undefined, page: 1, limit: 20 }
    }));
    expect(screen.getByRole("link", { name: "Open" })).toHaveAttribute("href", "/staff/requests/request-1");
  });

  it("requires confirmation and records a staff decision", async () => {
    render(
      <MemoryRouter initialEntries={["/staff/requests/request-1"]}>
        <Routes><Route path="/staff/requests/:id" element={<StaffRequestDetailPage />} /></Routes>
      </MemoryRouter>
    );
    await screen.findByText("Review REQ-TEST");
    fireEvent.click(screen.getByRole("button", { name: "Approve request" }));
    await screen.findByText("Request approved by staff.");
    expect(window.confirm).toHaveBeenCalled();
    expect(apiClient.post).toHaveBeenCalledWith("/requests/request-1/review", { decision: "APPROVED" });
  });

  it("registers an allocation and an authorized issue using form values", async () => {
    apiClient.get.mockImplementation((path) => {
      if (path === "/allocations") return Promise.resolve(paginated([allocation]));
      if (path === "/requests/request-1") return Promise.resolve({ data: { data: { ...requestRecord, status: "APPROVED" } } });
      if (path === "/inventory") return Promise.resolve(paginated([unit]));
      return Promise.resolve(paginated([]));
    });
    render(
      <MemoryRouter initialEntries={["/staff/requests/request-1"]}>
        <Routes><Route path="/staff/requests/:id" element={<StaffRequestDetailPage />} /></Routes>
      </MemoryRouter>
    );
    await screen.findByText("Allocate available units");
    fireEvent.click(screen.getByLabelText(/UNIT-TEST/));
    fireEvent.click(screen.getByRole("button", { name: "Reserve selected units" }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/allocations", { requestId: "request-1", unitIds: ["unit-1"] }));

    cleanup();
    render(<MemoryRouter><StaffAllocationsPage /></MemoryRouter>);
    await screen.findByText("ALC-TEST");
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.change(screen.getByLabelText("Issue reference"), { target: { value: "HOSP-TEST" } });
    fireEvent.change(screen.getByLabelText("Qualified authorizer name"), { target: { value: "Synthetic clinician" } });
    fireEvent.change(screen.getByLabelText("Authorizer credential/reference"), { target: { value: "SYN-001" } });
    fireEvent.change(screen.getByLabelText("Clinical authorization reference"), { target: { value: "CLINICAL-TEST" } });
    fireEvent.change(screen.getByLabelText("Compatibility decision reference"), { target: { value: "COMPAT-TEST" } });
    fireEvent.click(screen.getByRole("button", { name: "Record authorized issue" }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/issues", {
      allocationId: "allocation-1",
      unitIds: ["unit-1"],
      issueReference: "HOSP-TEST",
      authorizedBy: { name: "Synthetic clinician", credential: "SYN-001" },
      clinicalAuthorizationReference: "CLINICAL-TEST",
      compatibilityDecisionReference: "COMPAT-TEST",
      releaseAuthorized: true
    }));
  });

  it("loads real issue history and admin read-only overview", async () => {
    render(<MemoryRouter><StaffIssuesPage /></MemoryRouter>);
    expect(await screen.findByText("ISS-TEST")).toBeInTheDocument();
    expect(screen.getByText(/HOSP-TEST/)).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith("/issues", { params: { status: "ISSUED", page: 1, limit: 20 } });

    cleanup();
    render(<MemoryRouter><AdminRequestsOverviewPage /></MemoryRouter>);
    expect(await screen.findByText("Requests and issues overview")).toBeInTheDocument();
    expect(screen.getAllByText("REQ-TEST")).toHaveLength(2);
    expect(screen.getByText("ISS-TEST")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
