import { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Route,
  Routes,
} from "react-router-dom";
import { usePrototypeData } from "./data/PrototypeDataContext";
import PageLoading from "./components/PageLoading";
import AssistantChat from "./components/AssistantChat";

const BookingsPage = lazy(() => import("./pages/BookingsPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const FindTransportPage = lazy(() => import("./pages/FindTransportPage"));
const LoadsPage = lazy(() => import("./pages/LoadsPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const ProviderJourneysPage = lazy(
  () => import("./pages/ProviderJourneysPage"),
);
const TrackingPage = lazy(() => import("./pages/TrackingPage"));
const VehiclesPage = lazy(() => import("./pages/VehiclesPage"));

const farmerNavigation = [
  { to: "/", label: "Overview", icon: "⌂", end: true },
  { to: "/find-transport", label: "Available transport", icon: "⌕" },
  { to: "/loads", label: "My products", icon: "▤" },
  { to: "/bookings", label: "Bookings & trips", icon: "↗" },
  { to: "/tracking", label: "Goods tracking", icon: "⌖" },
  { to: "/vehicles", label: "Available vehicles", icon: "▰" },
  { to: "/profile", label: "Profile", icon: "◉" },
];

const driverNavigation = [
  { to: "/", label: "Overview", icon: "⌂", end: true },
  { to: "/loads", label: "Products to pick", icon: "▤" },
  { to: "/provider/journeys", label: "My routes & space", icon: "⇄" },
  { to: "/bookings", label: "Pickup requests", icon: "↗" },
  { to: "/vehicles", label: "My vehicles", icon: "▰" },
  { to: "/profile", label: "Profile", icon: "◉" },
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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "F";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function AppLayout() {
  const { currentFarmer, activeDriver, activeRole, setActiveRole } =
    usePrototypeData();
  const activeName =
    activeRole === "farmer"
      ? currentFarmer.name
      : (activeDriver?.name ?? "Driver");
  const navigation =
    activeRole === "farmer" ? farmerNavigation : driverNavigation;

  return (
    <>
      <header className="topbar">
        <NavLink className="brand" to="/" aria-label="Fieldfare home">
          <BrandMark />
          Fieldfare
        </NavLink>
        <div className="topbar-account">
          <div className="role-switcher" role="group" aria-label="Workspace role">
            <button
              type="button"
              className={`role-switch-btn${activeRole === "farmer" ? " role-switch-btn--active" : ""}`}
              onClick={() => setActiveRole("farmer")}
            >
              Farmer
            </button>
            <button
              type="button"
              className={`role-switch-btn${activeRole === "driver" ? " role-switch-btn--active" : ""}`}
              onClick={() => setActiveRole("driver")}
            >
              Driver
            </button>
          </div>
          <span className="account-avatar" aria-hidden="true">
            {getInitials(activeName)}
          </span>
          <span className="account-name">{activeName}</span>
        </div>
      </header>

      <div className="workspace">
        <aside className="sidebar">
          <p className="sidebar-label">WORKSPACE</p>
          <nav className="side-nav" aria-label="Workspace navigation">
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `side-link${isActive ? " side-link--active" : ""}`
                }
              >
                <span className="side-icon" aria-hidden="true">
                  {item.icon}
                </span>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="sidebar-help">
            <span className="help-mark" aria-hidden="true">
              ?
            </span>
            <strong>Need a hand?</strong>
            <span>Our transport support team is here to help.</span>
          </div>
          <p className="sidebar-version">Fieldfare prototype · v0.1</p>
        </aside>

        <main className="app-content">
          <Suspense fallback={<PageLoading label="Opening your workspace" />}>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/find-transport" element={<FindTransportPage />} />
              <Route path="/loads" element={<LoadsPage />} />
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
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>
      <footer className="app-footer">
        Fieldfare · Connected to MongoDB
      </footer>
      <AssistantChat />
    </>
  );
}

function AppRouter() {
  return (
    <Suspense fallback={<PageLoading label="Preparing Fieldfare" />}>
      <Routes>
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/*" element={<AppLayout />} />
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
