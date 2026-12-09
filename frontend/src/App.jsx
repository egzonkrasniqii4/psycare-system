import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import AppShell from "./components/layout/AppShell";
import BillingPage from "./pages/BillingPage";
import BillingPrintPage from "./pages/BillingPrintPage";
import CalendarPage from "./pages/CalendarPage";
import DashboardPage from "./pages/DashboardPage";
import LoginPage from "./pages/LoginPage";
import PatientProfilePage from "./pages/PatientProfilePage";
import PatientsPage from "./pages/PatientsPage";
import RegisterPage from "./pages/RegisterPage";
import ReportEditorPage from "./pages/ReportEditorPage";
import ReportPrintPage from "./pages/ReportPrintPage";
import ReportsPage from "./pages/ReportsPage";
import StaffLoginPage from "./pages/StaffLoginPage";
import { PATIENT_LOGIN, STAFF_LOGIN } from "./utils/loginPaths";
import TherapistsPage from "./pages/TherapistsPage";

export default function App() {
  return (
    <Routes>
      <Route path={PATIENT_LOGIN} element={<LoginPage />} />
      <Route path={STAFF_LOGIN} element={<StaffLoginPage />} />
      <Route path="/staff" element={<Navigate to={STAFF_LOGIN} replace />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/patients" element={<PatientsPage />} />
          <Route path="/patients/:id" element={<PatientProfilePage />} />
          <Route path="/therapists" element={<TherapistsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/reports/new" element={<ReportEditorPage />} />
          <Route path="/reports/:reportId" element={<ReportEditorPage />} />
          <Route path="/billing" element={<BillingPage />} />
        </Route>
        <Route path="/reports/:reportId/print" element={<ReportPrintPage />} />
        <Route path="/billing/:billId/print" element={<BillingPrintPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
