import AuthForm from "../components/auth/AuthForm";
import AuthPageLayout from "./AuthPageLayout";

export default function RegisterPage() {
  return <AuthPageLayout><AuthForm mode="register" /></AuthPageLayout>;
}
