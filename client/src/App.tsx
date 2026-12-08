import { Navigate, Route, Routes } from "react-router-dom";
import { ReviewProvider } from "./context/ReviewContext";
import { ReviewShell } from "./components/ReviewShell";
import { RequireAuth } from "./components/RequireAuth";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { SignupPage } from "./pages/SignupPage";
import { SelectPage } from "./pages/review/SelectPage";
import { ExtractPage } from "./pages/review/ExtractPage";
import { RisksPage } from "./pages/review/RisksPage";
import { MemoPage } from "./pages/review/MemoPage";
import { ResearchPage } from "./pages/review/ResearchPage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route
        path="/review"
        element={
          <RequireAuth>
            <ReviewProvider>
              <ReviewShell />
            </ReviewProvider>
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="select" replace />} />
        <Route path="select" element={<SelectPage />} />
        <Route path="extract" element={<ExtractPage />} />
        <Route path="risks" element={<RisksPage />} />
        <Route path="memo" element={<MemoPage />} />
        <Route path="research" element={<ResearchPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
