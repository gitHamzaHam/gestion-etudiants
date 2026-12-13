import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "../components/auth/ProtectedRoute";
import { AppLayout } from "../components/layout/AppLayout";
import { AccreditationsPage } from "../pages/AccreditationsPage";
import { DashboardPage } from "../pages/DashboardPage";
import { FilieresPage } from "../pages/FilieresPage";
import { LoginPage } from "../pages/LoginPage";
import { ModulesPage } from "../pages/ModulesPage";
import { ProfesseursPage } from "../pages/ProfesseursPage";
import { SemestresPage } from "../pages/SemestresPage";

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="accreditations" element={<AccreditationsPage />} />
            <Route path="filieres" element={<FilieresPage />} />
            <Route path="semestres" element={<SemestresPage />} />
            <Route path="modules" element={<ModulesPage />} />
            <Route path="professeurs" element={<ProfesseursPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
