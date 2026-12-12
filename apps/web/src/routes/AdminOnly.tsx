import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";

export default function AdminOnly() {
  const { user } = useAuth();
  return user?.role === "ADMIN"
    ? <Outlet />
    : <Navigate to="/events" replace state={{ notice: "Admin access is required to open that page." }} />;
}
