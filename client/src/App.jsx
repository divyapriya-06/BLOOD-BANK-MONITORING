import { Routes, Route } from "react-router-dom";
import { AuthProvider } from "./app/AuthContext";
import { ProtectedRoute } from "./app/ProtectedRoute";
import { AppLayout } from "./components/layout/AppLayout";
import { LoginPage } from "./features/auth/LoginPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { UsersPage } from "./features/users/UsersPage";
import { DepartmentsPage } from "./features/departments/DepartmentsPage";
import { DonorsPage } from "./features/donors/DonorsPage";
import { DonorRegistrationPage } from "./features/donors/DonorRegistrationPage";
import { DonorDetailPage } from "./features/donors/DonorDetailPage";
import { ScreeningPage } from "./features/screening/ScreeningPage";
import { ScreeningDetailPage } from "./features/screening/ScreeningDetailPage";
import { InventoryDashboardPage } from "./features/inventory/InventoryDashboardPage";
import { InventoryUnitsPage } from "./features/inventory/InventoryUnitsPage";
import { RegisterBloodUnitPage } from "./features/inventory/RegisterBloodUnitPage";
import { InventoryUnitDetailPage } from "./features/inventory/InventoryUnitDetailPage";
import { InventoryAlertsPage } from "./features/inventory/InventoryAlertsPage";
import { InventoryHistoryPage } from "./features/inventory/InventoryHistoryPage";
import { DepartmentRequestsPage } from "./features/requests/DepartmentRequestsPage";
import { DepartmentRequestDetailPage } from "./features/requests/DepartmentRequestDetailPage";
import { AdminRequestsOverviewPage, StaffAllocationsPage, StaffIssuesPage, StaffRequestDetailPage, StaffRequestsPage } from "./features/requests/StaffWorkflowPages";
import { ReportsPage } from "./features/reports/ReportsPage";

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route element={<ProtectedRoute roles={["ADMIN", "BLOOD_BANK_STAFF", "DEPARTMENT_STAFF"]} />}>
              <Route path="/reports" element={<ReportsPage />} />
            </Route>
            <Route element={<ProtectedRoute roles={["ADMIN"]} />}>
              <Route path="/inventory" element={<InventoryDashboardPage />} />
              <Route path="/admin/requests" element={<AdminRequestsOverviewPage />} />
            </Route>
            <Route element={<ProtectedRoute roles={["BLOOD_BANK_STAFF"]} />}>
              <Route path="/inventory" element={<InventoryDashboardPage />} />
              <Route path="/inventory/units" element={<InventoryUnitsPage />} />
              <Route path="/inventory/new" element={<RegisterBloodUnitPage />} />
              <Route path="/inventory/units/:id" element={<InventoryUnitDetailPage />} />
              <Route path="/inventory/alerts" element={<InventoryAlertsPage />} />
              <Route path="/inventory/history" element={<InventoryHistoryPage />} />
            </Route>
            <Route element={<ProtectedRoute roles={["ADMIN"]} />}>
              <Route path="/users" element={<UsersPage />} />
              <Route path="/departments" element={<DepartmentsPage />} />
            </Route>
            <Route element={<ProtectedRoute roles={["BLOOD_BANK_STAFF"]} />}>
              <Route path="/donors" element={<DonorsPage />} />
              <Route path="/donors/new" element={<DonorRegistrationPage />} />
              <Route path="/donors/:id" element={<DonorDetailPage />} />
              <Route path="/screenings" element={<ScreeningPage />} />
              <Route path="/screenings/:id" element={<ScreeningDetailPage />} />
              <Route path="/staff/requests" element={<StaffRequestsPage />} />
              <Route path="/staff/requests/:id" element={<StaffRequestDetailPage />} />
              <Route path="/staff/allocations" element={<StaffAllocationsPage />} />
              <Route path="/staff/issues" element={<StaffIssuesPage />} />
            </Route>
            <Route element={<ProtectedRoute roles={["DEPARTMENT_STAFF"]} />}>
              <Route path="/department/requests" element={<DepartmentRequestsPage />} />
              <Route path="/department/requests/:id" element={<DepartmentRequestDetailPage />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<LoginPage />} />
      </Routes>
    </AuthProvider>
  );
}
