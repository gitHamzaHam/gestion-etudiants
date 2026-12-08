import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "../components/layout/AppLayout";
import { AccreditationsPage } from "../pages/AccreditationsPage";
import { DashboardPage } from "../pages/DashboardPage";
import { FilieresPage } from "../pages/FilieresPage";
import { ModulesPage } from "../pages/ModulesPage";
import { SemestresPage } from "../pages/SemestresPage";

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="accreditations" element={<AccreditationsPage />} />
          <Route path="filieres" element={<FilieresPage />} />
          <Route path="semestres" element={<SemestresPage />} />
          <Route path="modules" element={<ModulesPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
