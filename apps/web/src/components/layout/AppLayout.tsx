import { Outlet } from "react-router-dom";
import Header from "./Header";
import Footer from "./Footer";

export default function AppLayout() {
  return (
    <div className="app-shell">
      <Header />
      <div className="page-content"><Outlet /></div>
      <Footer />
    </div>
  );
}
