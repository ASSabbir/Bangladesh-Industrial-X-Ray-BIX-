import { Outlet } from "react-router-dom";
import { useLocation } from "react-router-dom";
import { useSeo, PAGES } from "./Seo";
import Navbar from "./Navbar";
import Footer from "./Footer";
import FloatingContact from "./FloatingContact";

export default function PublicLayout() {
  const { pathname } = useLocation();
  const page = PAGES[pathname];
  const detail = /^\/(services|equipment|completed-projects|training)\//.test(pathname);
  useSeo(page?.[0] || "Bangladesh Industrial X-Ray", page?.[1], !page && !detail);
  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <FloatingContact />
    </div>
  );
}