import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function RequireAuth({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const location = useLocation();

  if (!auth.ready) {
    return (
      <div className="app-shell flex min-h-screen items-center justify-center text-sm text-muted">
        …
      </div>
    );
  }

  if (!auth.user || !auth.token) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return children;
}
