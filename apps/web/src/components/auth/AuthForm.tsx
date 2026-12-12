import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthProvider";
import { ApiError, login, register } from "../../lib/api";

interface AuthFormProps {
  mode: "login" | "register";
}

export default function AuthForm({ mode }: AuthFormProps) {
  const isRegister = mode === "register";
  const { signIn } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const locationState = location.state as { notice?: string; from?: { pathname?: string } } | null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const session = isRegister
        ? await register(name.trim(), email.trim(), password)
        : await login(email.trim(), password);
      signIn(session);
      navigate(locationState?.from?.pathname || "/events", { replace: true });
    } catch (submitError) {
      setError(submitError instanceof ApiError || submitError instanceof Error
        ? submitError.message
        : "Could not sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="auth-panel" aria-labelledby="auth-title">
      <div className="auth-panel-heading">
        <p className="section-kicker">{isRegister ? "Make it a plan" : "Good to have you back"}</p>
        <h2 id="auth-title">{isRegister ? "Create your account" : "Welcome back"}</h2>
        <p>{isRegister ? "One account for all the things worth going out for." : "Sign in to see what’s coming up."}</p>
      </div>

      {locationState?.notice && <p className="notice-box" role="status">{locationState.notice}</p>}
      {error && <p className="error-box" role="alert">{error}</p>}

      <form className="auth-form" onSubmit={handleSubmit}>
        {isRegister && (
          <div className="form-field">
            <label htmlFor="auth-name">Your name</label>
            <input
              autoComplete="name"
              id="auth-name"
              maxLength={100}
              onChange={(event) => setName(event.target.value)}
              required
              value={name}
            />
          </div>
        )}
        <div className="form-field">
          <label htmlFor="auth-email">Email address</label>
          <input
            autoComplete="email"
            id="auth-email"
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
        </div>
        <div className="form-field">
          <label htmlFor="auth-password">Password</label>
          <input
            autoComplete={isRegister ? "new-password" : "current-password"}
            id="auth-password"
            maxLength={72}
            minLength={isRegister ? 8 : undefined}
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
          {isRegister && <p className="field-help">Use at least 8 characters.</p>}
        </div>
        <button className="button-primary auth-submit" disabled={loading} type="submit">
          {loading ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
        </button>
      </form>

      <p className="auth-switch">
        {isRegister ? "Already have an account?" : "New to Gather?"}{" "}
        <Link to={isRegister ? "/login" : "/register"}>
          {isRegister ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </section>
  );
}
