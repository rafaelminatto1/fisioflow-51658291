import { lazy } from "react";
import { Route } from "react-router-dom";

const PatientCalendarActionPage = lazy(() => import("@/pages/public/PatientCalendarActionPage"));

export const publicCalendarRoutes = (
  <Route path="/c/:token" element={<PatientCalendarActionPage />} />
);
