import { lazy, Suspense, useEffect, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Route,
  Routes,
} from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import { usePrototypeData } from "./data/PrototypeDataContext";
import PageLoading from "./components/PageLoading";
import AssistantChat from "./components/AssistantChat";
import NotificationBell from "./components/NotificationBell";
import ProfileMenu from "./components/ProfileMenu";
import { useLanguage } from "./i18n/LanguageContext";

const BookingsPage = lazy(() => import("./pages/BookingsPage"));
const ContactsPage = lazy(() => import("./pages/ContactsPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const DocsPage = lazy(() => import("./pages/DocsPage"));
const FindTransportPage = lazy(() => import("./pages/FindTransportPage"));
const LandingPage = lazy(() => import("./pages/LandingPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const LoadsPage = lazy(() => import("./pages/LoadsPage"));
const MarketPricesPage = lazy(() => import("./pages/MarketPricesPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const ProviderJourneysPage = lazy(
  () => import("./pages/ProviderJourneysPage"),
);
const TrackingPage = lazy(() => import("./pages/TrackingPage"));
const VehiclesPage = lazy(() => import("./pages/VehiclesPage"));

const farmerNavigation = [
  { to: "/", key: "nav.overview", icon: "⌂", end: true },
  { to: "/find-transport", key: "nav.findTransport", icon: "⌕" },
  { to: "/loads", key: "nav.myProducts", icon: "▤" },
  { to: "/market-prices", key: "nav.marketPrices", icon: "₹" },
  { to: "/bookings", key: "nav.bookings", icon: "↗" },
  { to: "/tracking", key: "nav.tracking", icon: "⌖" },
  { to: "/vehicles", key: "nav.availableVehicles", icon: "▰" },
  { to: "/contacts", key: "nav.contacts", icon: "✉" },
  { to: "/profile", key: "nav.profile", icon: "◉" },
];

const driverNavigation = [
  { to: "/", key: "nav.overview", icon: "⌂", end: true },
  { to: "/loads", key: "nav.productsToPick", icon: "▤" },
  { to: "/provider/journeys", key: "nav.myRoutes", icon: "⇄" },
  { to: "/bookings", key: "nav.pickupRequests", icon: "↗" },
  { to: "/vehicles", key: "nav.myVehicles", icon: "▰" },
  { to: "/contacts", key: "nav.contacts", icon: "✉" },
  { to: "/profile", key: "nav.profile", icon: "◉" },
];

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        <path
          d="M19.5 4.5c-7.7.2-12.4 2.8-12.4 8.1a4.9 4.9 0 0 0 4.8 4.8c5.4 0 7.4-5.3 7.6-12.9Z"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.8"
        />
        <path
          d="M4.5 20c2.4-4.9 5.5-7.9 10.1-10.5"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.8"
        />
      </svg>
    </span>
  );
}

function AppLayout() {
  const { activeRole } = usePrototypeData();
  const { t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigation =
    activeRole === "farmer" ? farmerNavigation : driverNavigation;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileMenuOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileMenuOpen]);

  return (
    <>
      <header className="topbar">
        <div className="topbar-left">
          <button
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
            className="mobile-menu-btn"
            onClick={() => setMobileMenuOpen((open) => !open)}
            type="button"
          >
            <svg
              aria-hidden="true"
              fill="none"
              height="20"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              viewBox="0 0 24 24"
              width="20"
            >
              {mobileMenuOpen ? (
                <>
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </>
              ) : (
                <>
                  <path d="M4 6h16" />
                  <path d="M4 12h16" />
                  <path d="M4 18h16" />
                </>
              )}
            </svg>
          </button>
          <NavLink className="brand" to="/" aria-label="Fieldfare home">
            <BrandMark />
            {t("brand.name")}
          </NavLink>
        </div>
        <div className="topbar-account">
          <NotificationBell />
          <ProfileMenu />
        </div>
      </header>

      <div className="workspace">
        {mobileMenuOpen && (
          <div
            aria-hidden="true"
            className="sidebar-backdrop"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}
        <aside className={`sidebar${mobileMenuOpen ? " sidebar--open" : ""}`}>
          <p className="sidebar-label">{t("sidebar.workspace")}</p>
          <nav className="side-nav" aria-label="Workspace navigation">
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `side-link${isActive ? " side-link--active" : ""}`
                }
              >
                <span className="side-icon" aria-hidden="true">
                  {item.icon}
                </span>
                {t(item.key)}
              </NavLink>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="sidebar-help">
              <span className="help-mark" aria-hidden="true">
                ?
              </span>
              <strong>{t("sidebar.needHand")}</strong>
              <span>{t("sidebar.supportCopy")}</span>
            </div>
            <div className="apk-sidebar-card">
              <span className="apk-badge">{t("apk.badge")}</span>
              <strong>{t("apk.hookTitle")}</strong>
              <span>{t("apk.miniCopy")}</span>
              <a
                className="apk-download-btn"
                download="Fieldfare.apk"
                href="https://github.com/Sibibalasankar/AI-Transport-pooling/releases/latest/download/Fieldfare.apk"
                rel="noopener noreferrer"
              >
                {t("apk.downloadBtn")}
              </a>
            </div>
            <p className="sidebar-version">
              Fieldfare · v0.1 ·{" "}
              <NavLink
                onClick={() => setMobileMenuOpen(false)}
                style={{ color: "inherit", textDecoration: "underline" }}
                to="/docs"
              >
                Docs
              </NavLink>
            </p>
          </div>
        </aside>

        <main className="app-content">
          <Suspense fallback={<PageLoading label="Opening your workspace" />}>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/find-transport" element={<FindTransportPage />} />
              <Route path="/loads" element={<LoadsPage />} />
              <Route path="/market-prices" element={<MarketPricesPage />} />
              <Route path="/bookings" element={<BookingsPage />} />
              <Route path="/tracking" element={<TrackingPage />} />
              <Route
                path="/tracking/:bookingId"
                element={<TrackingPage />}
              />
              <Route
                path="/provider/journeys"
                element={<ProviderJourneysPage />}
              />
              <Route path="/vehicles" element={<VehiclesPage />} />
              <Route path="/contacts" element={<ContactsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/docs" element={<DocsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          <footer className="app-footer">
            {t("footer.connected")}
          </footer>
        </main>
      </div>
      <AssistantChat />
    </>
  );
}

function AppRouter() {
  const { isAuthenticated } = useAuth();

  return (
    <Suspense fallback={<PageLoading label="Preparing Fieldfare" />}>
      <Routes>
        <Route
          path="/"
          element={isAuthenticated ? <AppLayout /> : <LandingPage />}
        />
        <Route
          path="/login"
          element={
            isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />
          }
        />
        <Route path="/docs" element={<DocsPage />} />
        <Route
          path="/*"
          element={
            isAuthenticated ? <AppLayout /> : <Navigate to="/" replace />
          }
        />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRouter />
    </BrowserRouter>
  );
}
