import { Navigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";

export default function HomeRedirect() {
  const { isAuthenticated } = useAuth();
  return <Navigate to={isAuthenticated ? "/events" : "/login"} replace />;
}
