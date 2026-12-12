import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../../auth/AuthProvider";

export default function Header() {
  const { isAuthenticated, user, signOut } = useAuth();

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link className="brand" to="/" aria-label="Gather home">
          <span className="brand-mark" aria-hidden="true">g</span>
          <span>gather<span className="brand-period">.</span></span>
        </Link>
        <nav className="header-nav" aria-label="Main navigation">
          {isAuthenticated ? (
            <>
              <NavLink className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} to="/events">Events</NavLink>
              <NavLink className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} to="/bookings">My bookings</NavLink>
              {user?.role === "ADMIN" && <NavLink className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} to="/admin">Admin</NavLink>}
              {user?.name && <span className="welcome-name">{user.name}</span>}
              <button className="button-quiet" onClick={signOut} type="button">Sign out</button>
            </>
          ) : (
            <>
              <NavLink className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} to="/login">Sign in</NavLink>
              <NavLink className="button-primary header-join" to="/register">Join Gather</NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
