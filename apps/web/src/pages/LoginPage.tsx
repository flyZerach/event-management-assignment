import AuthForm from "../components/auth/AuthForm";
import AuthPageLayout from "./AuthPageLayout";

export default function LoginPage() {
  return <AuthPageLayout><AuthForm mode="login" /></AuthPageLayout>;
}
