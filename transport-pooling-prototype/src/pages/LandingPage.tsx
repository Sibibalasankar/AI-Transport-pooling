import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import BrandMark from "../components/BrandMark";
import LanguageToggle from "../components/LanguageToggle";
import {
  journeys,
  users,
  vehicles,
} from "../data/mock-data";
import { useLanguage } from "../i18n/LanguageContext";
import type { CargoCategory } from "../models";

const APK_URL =
  "https://github.com/Sibibalasankar/AI-Transport-pooling/releases/latest/download/Fieldfare.apk";

const categoryFilters: Array<"all" | CargoCategory> = [
  "all",
  "vegetables",
  "grains",
  "fruit",
  "mixed",
];

const tourSteps = [
  {
    id: "post",
    step: "01",
    title: "Post Your Harvest Load",
    badge: "Farmer Workspace",
    summary:
      "Add crop type, weight in kg, pickup town, market destination, and preferred travel date in seconds.",
    metrics: [
      { label: "Sample Load", value: "Tomatoes · 350 kg" },
      { label: "Route", value: "Thanjavur → Chennai" },
      { label: "Target Budget", value: "₹1,300" },
    ],
  },
  {
    id: "match",
    step: "02",
    title: "Match Spare Vehicle Space",
    badge: "Shared Pooling",
    summary:
      "Discover verified covered mini trucks, open goods vehicles, and refrigerated vans already heading toward your mandi.",
    metrics: [
      { label: "Vehicle", value: "Covered mini truck" },
      { label: "Open Space", value: "450 kg / 1,200 kg" },
      { label: "Est. Shared Fare", value: "₹1,200" },
    ],
  },
  {
    id: "track",
    step: "03",
    title: "Coordinate & Follow Delivery",
    badge: "Web + Android App",
    summary:
      "Message or call drivers directly, switch cleanly between English and தமிழ், and follow route milestones to the market.",
    metrics: [
      { label: "Sample Transit", value: "Madurai → Chennai" },
      { label: "Current Area", value: "Near Villupuram" },
      { label: "Progress", value: "76% · ETA ~1h 45m" },
    ],
  },
];

function BannerTruckIllustration() {
  return (
    <svg
      className="lp-banner-truck"
      viewBox="0 0 132 72"
      fill="none"
      aria-hidden="true"
    >
      {/* Motion puffs */}
      <path
        d="M8 38h22M14 48h16M4 28h14"
        stroke="#bddac4"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="24" cy="20" r="7" fill="#d4e9d8" opacity="0.7" />
      <circle cx="14" cy="26" r="5" fill="#d4e9d8" opacity="0.55" />
      {/* Ground shadow */}
      <ellipse cx="78" cy="61" rx="44" ry="5" fill="#cde3d1" />
      {/* Cargo box */}
      <rect
        x="34"
        y="16"
        width="54"
        height="36"
        rx="8"
        fill="#b8dcbf"
        stroke="#2f704b"
        strokeWidth="2.2"
      />
      {/* Leaf emblem inside cargo box */}
      <path
        d="M68 25c-7 .3-11 2.7-11 7.2a4.4 4.4 0 0 0 4.4 4.3c4.8 0 6.4-4.6 6.6-11.5Z"
        fill="#2f704b"
        opacity="0.22"
      />
      <path
        d="M54 41c2.5-4.3 5.5-7 9.8-9.3"
        stroke="#2f704b"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.5"
      />
      {/* Truck cabin */}
      <path
        d="M88 26h17.5a5 5 0 0 1 4.4 2.7l7 13.3a5 5 0 0 1 .6 2.3V48a4 4 0 0 1-4 4H88V26Z"
        fill="#2f704b"
      />
      {/* Window */}
      <path
        d="M93 30.5h11.2a2.5 2.5 0 0 1 2.2 1.3l4.2 8.2H93v-9.5Z"
        fill="#e7f4ea"
      />
      {/* Headlight */}
      <rect x="113" y="44" width="4.5" height="3.2" rx="1.6" fill="#ffd97d" />
      {/* Wheels */}
      <circle
        cx="54"
        cy="53"
        r="8.5"
        fill="#1e3c2b"
        stroke="#edf5ee"
        strokeWidth="2.5"
      />
      <circle cx="54" cy="53" r="3.1" fill="#8fd1a3" />
      <circle
        cx="102"
        cy="53"
        r="8.5"
        fill="#1e3c2b"
        stroke="#edf5ee"
        strokeWidth="2.5"
      />
      <circle cx="102" cy="53" r="3.1" fill="#8fd1a3" />
    </svg>
  );
}

function formatInr(amount: number) {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export default function LandingPage() {
  const { t, lang } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeFilter, setActiveFilter] = useState<"all" | CargoCategory>("all");
  const [tourOpen, setTourOpen] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 12);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!tourOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setTourOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [tourOpen]);

  const totalOpenSpaceKg = useMemo(
    () => journeys.reduce((sum, j) => sum + j.remainingCapacityKg, 0),
    [],
  );

  const filteredJourneys = useMemo(() => {
    if (activeFilter === "all") return journeys;
    return journeys.filter((j) => j.cargoCategories.includes(activeFilter));
  }, [activeFilter]);

  const benefits = [
    {
      id: "cost",
      title: lang === "ta" ? "குறைந்த போக்குவரத்து செலவு" : "Lower Transport Cost",
      description:
        lang === "ta"
          ? "தஞ்சாவூர் → சென்னை போன்ற வழித்தடங்களில் வாகன இடத்தைப் பகிர்ந்து செலவைக் குறையுங்கள்."
          : "Share spare vehicle space on corridors like Thanjavur → Chennai and reduce per-trip expenses.",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 5h10M7 9.5h10M7 14l6.5 6M7 5h4a4 4 0 0 1 0 9H7" />
        </svg>
      ),
    },
    {
      id: "util",
      title: lang === "ta" ? "அதிக வாகன பயன்பாடு" : "Higher Vehicle Utilization",
      description:
        lang === "ta"
          ? "அருகிலுள்ள 250–600 கிலோ சுமைகளை மினி டிரக், திறந்த வாகனம் & குளிரூட்டப்பட்ட வேன்களுடன் இணையுங்கள்."
          : "Connect 250–600 kg farm loads with open space on mini trucks, open beds, and cold vans.",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
    {
      id: "safe",
      title: lang === "ta" ? "பாதுகாப்பான & கண்காணிக்கக்கூடியது" : "Safe & Trackable Trips",
      description:
        lang === "ta"
          ? "சரிபார்க்கப்பட்ட விவசாயிகள் மற்றும் ஓட்டுநர்கள், நிலை புதுப்பிப்புகள் மற்றும் வழித்தட வரைபடம்."
          : "Verified farmers and drivers, booking status updates, and route tracking in one workspace.",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      ),
    },
    {
      id: "farmer",
      title: lang === "ta" ? "விவசாயி முதன்மை & இருமொழி" : "Farmer First & Bilingual",
      description:
        lang === "ta"
          ? "எளிய ஆங்கிலம் / தமிழ் மாற்றி, நேரடி உரையாடல் மற்றும் ஆண்ட்ராய்டு செயலி வசதி."
          : "Built for local routes with instant EN / தமிழ் switching, direct driver chat, and an Android app.",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19.5 4.5c-7.7.2-12.4 2.8-12.4 8.1a4.9 4.9 0 0 0 4.8 4.8c5.4 0 7.4-5.3 7.6-12.9Z" />
          <path d="M4.5 20c2.4-4.9 5.5-7.9 10.1-10.5" />
        </svg>
      ),
    },
  ];

  const steps = [
    {
      id: "1",
      title: lang === "ta" ? "1. அறுவடையைச் சேர்" : "1. Add Your Harvest",
      description:
        lang === "ta"
          ? "பொருள் வகை, எடை மற்றும் பயணத் தேதியை உள்ளிடவும்."
          : "List your cargo type, weight in kg, pickup, and market needs.",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19.5 4.5c-7.7.2-12.4 2.8-12.4 8.1a4.9 4.9 0 0 0 4.8 4.8c5.4 0 7.4-5.3 7.6-12.9Z" />
          <path d="M4.5 20c2.4-4.9 5.5-7.9 10.1-10.5" />
        </svg>
      ),
    },
    {
      id: "2",
      title: lang === "ta" ? "2. பகிர்ந்த வாகனம் கண்டுபிடி" : "2. Find a Shared Transport",
      description:
        lang === "ta"
          ? "அருகிலுள்ள வாகனங்கள் மற்றும் காலி இடங்களைப் பார்க்கவும்."
          : "Get matched with nearby vehicles, open kg space, and fair rates.",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
          <path d="M15 18H9" />
          <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
          <circle cx="17" cy="18" r="2" />
          <circle cx="7" cy="18" r="2" />
        </svg>
      ),
    },
    {
      id: "3",
      title: lang === "ta" ? "3. இணைந்து பயணி" : "3. Move Together",
      description:
        lang === "ta"
          ? "ஓட்டுநருடன் தொடர்பு கொண்டு விநியோகத்தைக் கண்காணிக்கவும்."
          : "Confirm pickup, chat with drivers, and deliver with ease.",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m7.5 4.27 9 5.15" />
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
          <path d="m3.3 7 8.7 5 8.7-5" />
          <path d="M12 22V12" />
        </svg>
      ),
    },
  ];

  const impacts = [
    {
      title: lang === "ta" ? "அதிக வருமானம்" : "Higher Earnings",
      subtitle:
        lang === "ta"
          ? "காலி இடத்தை நிரப்பும் ஓட்டுநர்களுக்கு"
          : "for transporters filling empty return space",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
          <polyline points="16 7 22 7 22 13" />
        </svg>
      ),
    },
    {
      title: lang === "ta" ? "விரைவான சந்தை அணுகல்" : "Faster Market Access",
      subtitle:
        lang === "ta"
          ? "கோயம்பேடு & திருச்சி செல்லும் விவசாயிகளுக்கு"
          : "for farmers shipping to Koyambedu & Trichy",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 9h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z" />
          <path d="m3 9 2.45-4.9A2 2 0 0 1 7.24 3h9.52a2 2 0 0 1 1.8 1.1L21 9" />
          <path d="M12 3v6" />
        </svg>
      ),
    },
    {
      title: lang === "ta" ? "குறைந்த உணவு விரயம்" : "Less Food Waste",
      subtitle:
        lang === "ta"
          ? "மூடிய & குளிரூட்டப்பட்ட வாகனங்களின் சரியான விநியோகம்"
          : "with timely covered & cold-van pooling",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19.5 4.5c-7.7.2-12.4 2.8-12.4 8.1a4.9 4.9 0 0 0 4.8 4.8c5.4 0 7.4-5.3 7.6-12.9Z" />
          <path d="M4.5 20c2.4-4.9 5.5-7.9 10.1-10.5" />
        </svg>
      ),
    },
  ];

  const currentTour = tourSteps[tourIndex];

  return (
    <div className="lp-page">
      <header className={`lp-header${scrolled ? " lp-header--scrolled" : ""}`}>
        <div className="lp-header-inner">
          <Link className="lp-brand" to="/" aria-label="Fieldfare home">
            <BrandMark />
          </Link>

          <nav
            className={`lp-nav${menuOpen ? " lp-nav--open" : ""}`}
            aria-label="Main navigation"
          >
            <a href="#benefits" onClick={() => setMenuOpen(false)}>
              {t("landing.why")}
            </a>
            <a href="#how-it-works" onClick={() => setMenuOpen(false)}>
              {t("landing.how")}
            </a>
            <a href="#routes" onClick={() => setMenuOpen(false)}>
              {t("landing.routes")}
            </a>
            <a href="#impact" onClick={() => setMenuOpen(false)}>
              {t("landing.impact")}
            </a>
            <Link to="/docs" onClick={() => setMenuOpen(false)}>
              {t("landing.docs")}
            </Link>
          </nav>

          <div className="lp-header-actions">
            <LanguageToggle />
            <Link className="lp-btn lp-btn--outline lp-btn--sm" to="/login">
              {t("landing.signIn")}
            </Link>
            <Link className="lp-btn lp-btn--primary lp-btn--sm lp-hide-xs" to="/login">
              {t("landing.getStartedNav")}
            </Link>
            <button
              type="button"
              className="lp-menu-toggle"
              aria-expanded={menuOpen}
              aria-label="Toggle menu"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
                {menuOpen ? (
                  <>
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </>
                ) : (
                  <>
                    <path d="M4 7h16" />
                    <path d="M4 12h16" />
                    <path d="M4 17h16" />
                  </>
                )}
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main className="lp-main">
        {/* HERO SECTION */}
        <section className="lp-hero lp-container">
          <div className="lp-hero-copy">
            <span className="lp-pill-badge">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 22V12" />
                <path d="M12 12c0-4 3.5-7 7.5-7 0 4-3.5 7-7.5 7Z" />
                <path d="M12 15c0-3.2-2.8-5.5-6-5.5 0 3.2 2.8 5.5 6 5.5Z" />
              </svg>
              {t("landing.eyebrow")}
            </span>

            <h1>
              {t("landing.heroTitle")}{" "}
              <span>{t("landing.heroHighlight")}</span>
            </h1>

            <p className="lp-hero-desc">{t("landing.heroDesc")}</p>

            <div className="lp-hero-actions">
              <Link className="lp-btn lp-btn--primary lp-btn--lg" to="/login">
                {t("landing.getStarted")}
                <span className="lp-arrow" aria-hidden="true">→</span>
              </Link>
              <a
                className="lp-btn lp-btn--outline lp-btn--lg"
                download="Fieldfare.apk"
                href={APK_URL}
                rel="noopener noreferrer"
              >
                {t("landing.downloadApp")}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" x2="12" y1="15" y2="3" />
                </svg>
              </a>
            </div>

            <div className="lp-hero-stats" aria-label="Platform highlights">
              <div className="lp-stat">
                <span className="lp-stat-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                    <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
                  </svg>
                </span>
                <div>
                  <strong>{totalOpenSpaceKg.toLocaleString("en-IN")} kg</strong>
                  <span>{t("landing.statSpace")}</span>
                </div>
              </div>

              <div className="lp-stat">
                <span className="lp-stat-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
                    <path d="M15 18H9" />
                    <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
                    <circle cx="17" cy="18" r="2" />
                    <circle cx="7" cy="18" r="2" />
                  </svg>
                </span>
                <div>
                  <strong>{vehicles.length} Classes</strong>
                  <span>{t("landing.statVehicles")}</span>
                </div>
              </div>

              <div className="lp-stat">
                <span className="lp-stat-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                </span>
                <div>
                  <strong>Up to 40%</strong>
                  <span>{t("landing.statSavings")}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lp-hero-visual">
            <div className="lp-hero-card">
              <img
                src="/fieldfare-hero-scene.jpg"
                alt="A South Indian farmer booking shared transport on his phone while a loaded produce mini truck heads toward the market"
                fetchPriority="high"
              />
              <div className="lp-hero-card-scrim" aria-hidden="true" />

              {/* Top 4 Glass Feature Pills */}
              <div className="lp-hero-pills" aria-hidden="true">
                <div className="lp-glass-pill">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
                    <path d="M15 18H9" />
                    <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
                    <circle cx="17" cy="18" r="2" />
                    <circle cx="7" cy="18" r="2" />
                  </svg>
                  <span>{t("landing.pillShare")}</span>
                </div>
                <div className="lp-glass-pill">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0Z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  <span>{t("landing.pillBook")}</span>
                </div>
                <div className="lp-glass-pill">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                  <span>{t("landing.pillSave")}</span>
                </div>
                <div className="lp-glass-pill">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                  <span>{t("landing.pillTogether")}</span>
                </div>
              </div>

              {/* Animated Route Overlay */}
              <div className="lp-route-overlay" aria-hidden="true">
                <svg className="lp-route-svg" viewBox="0 0 420 130" fill="none">
                  <path
                    d="M42 98 C 125 96, 155 56, 232 58 C 296 60, 322 28, 372 28"
                    stroke="rgba(255,255,255,0.92)"
                    strokeWidth="2.8"
                    strokeDasharray="6 6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M42 98 C 125 96, 155 56, 232 58 C 296 60, 322 28, 372 28"
                    stroke="#3fb573"
                    strokeWidth="2.8"
                    strokeDasharray="110 400"
                    strokeLinecap="round"
                    className="lp-route-pulse"
                  />
                  <circle cx="42" cy="98" r="6" fill="#2f704b" stroke="#fff" strokeWidth="2.5" />
                  <circle cx="215" cy="59" r="5" fill="#fff" stroke="#2f704b" strokeWidth="2.5" />
                  <circle cx="372" cy="28" r="7" fill="#1e8e4e" stroke="#fff" strokeWidth="2.5" />
                </svg>

                <span className="lp-pin lp-pin--origin">
                  <i />
                  {t("landing.routeOrigin")}
                </span>
                <span className="lp-pin lp-pin--stop">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
                    <circle cx="17" cy="18" r="2" />
                    <circle cx="7" cy="18" r="2" />
                  </svg>
                  {t("landing.routeStop")}
                </span>
                <span className="lp-pin lp-pin--dest">
                  <i />
                  {t("landing.routeDest")}
                </span>
              </div>

              {/* Handwritten Tagline */}
              <p className="lp-hero-tagline">{t("landing.tagline")}</p>
            </div>
          </div>
        </section>

        {/* MID HORIZONTAL BANNER */}
        <section className="lp-container lp-banner-wrap" aria-label="Book a transport">
          <div className="lp-banner">
            <BannerTruckIllustration />
            <div className="lp-banner-copy">
              <span className="lp-banner-kicker">{t("landing.bannerKicker")}</span>
              <h2>{t("landing.bannerTitle")}</h2>
              <p>{t("landing.bannerDesc")}</p>
            </div>
            <Link className="lp-btn lp-btn--primary lp-btn--lg lp-banner-cta" to="/login">
              {t("landing.bannerBtn")}
              <span className="lp-arrow" aria-hidden="true">→</span>
            </Link>
          </div>
        </section>

        {/* FEATURES SECTION */}
        <section className="lp-container lp-section" id="benefits" aria-labelledby="benefits-title">
          <div className="lp-section-head">
            <div>
              <p className="lp-kicker">{t("landing.featuresKicker")}</p>
              <h2 id="benefits-title">{t("landing.featuresTitle")}</h2>
            </div>
            <a className="lp-section-link" href="#routes">
              {t("landing.exploreFeatures")} <span aria-hidden="true">→</span>
            </a>
          </div>

          <div className="lp-feature-grid">
            {benefits.map((benefit) => (
              <article className="lp-feature-card" key={benefit.id}>
                <span className="lp-feature-icon" aria-hidden="true">
                  {benefit.icon}
                </span>
                <h3>{benefit.title}</h3>
                <p>{benefit.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* ACTIVE CORRIDORS & FLEET CARDS (AS PER PROJECT) */}
        <section className="lp-container lp-section lp-routes-section" id="routes" aria-labelledby="routes-title">
          <div className="lp-section-head">
            <div>
              <p className="lp-kicker">{t("landing.corridorsKicker")}</p>
              <h2 id="routes-title">{t("landing.corridorsTitle")}</h2>
              <p className="lp-section-sub">{t("landing.corridorsDesc")}</p>
            </div>
            <div className="lp-filter-chips" role="tablist" aria-label="Filter routes by cargo">
              {categoryFilters.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={activeFilter === cat}
                  className={`lp-chip${activeFilter === cat ? " lp-chip--active" : ""}`}
                  onClick={() => setActiveFilter(cat)}
                >
                  {cat === "all" ? (lang === "ta" ? "அனைத்தும்" : "All") : t(`cargo.${cat}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="lp-corridor-grid">
            {filteredJourneys.length === 0 ? (
              <p className="lp-empty-state">
                {lang === "ta"
                  ? "இந்த வகையுடன் பொருந்தும் மாதிரி வழித்தடங்கள் இல்லை."
                  : "No starter corridors match this cargo type."}
              </p>
            ) : (
              filteredJourneys.map((journey) => {
                const vehicle = vehicles.find((v) => v.id === journey.vehicleId);
                const driver = users.find((u) => u.id === journey.driverId);
                const usedKg = journey.capacityKg - journey.remainingCapacityKg;
                const fillPct = Math.round((usedKg / journey.capacityKg) * 100);
                const origin = journey.route[0];
                const destination = journey.route[journey.route.length - 1];
                const stops = journey.route.slice(1, -1);

                return (
                  <article className="lp-corridor-card" key={journey.id}>
                    <div className="lp-corridor-top">
                      <span className="lp-vehicle-tag">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
                          <path d="M15 18H9" />
                          <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
                          <circle cx="17" cy="18" r="2" />
                          <circle cx="7" cy="18" r="2" />
                        </svg>
                        {vehicle?.vehicleType ?? "Shared truck"}
                      </span>
                      <span className="lp-open-badge">
                        <i /> {journey.remainingCapacityKg} kg open
                      </span>
                    </div>

                    <h3 className="lp-corridor-route">
                      <span>{origin}</span>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                        <path d="M5 12h14m-5-5 5 5-5 5" />
                      </svg>
                      <span>{destination}</span>
                    </h3>

                    {stops.length > 0 && (
                      <p className="lp-corridor-stops">
                        Via {stops.join(" · ")}
                      </p>
                    )}

                    <div className="lp-corridor-driver">
                      <span className="lp-driver-avatar" aria-hidden="true">
                        {(driver?.name ?? "D").slice(0, 1)}
                      </span>
                      <div>
                        <strong>{driver?.name ?? "Verified driver"}</strong>
                        <span>
                          {vehicle?.registration} · ★ {journey.rating.toFixed(1)} ({journey.completedTrips} trips)
                        </span>
                      </div>
                    </div>

                    <div className="lp-corridor-cargo">
                      {journey.cargoCategories.map((cat) => (
                        <span className="lp-cargo-pill" key={cat}>
                          {t(`cargo.${cat}`)}
                        </span>
                      ))}
                      {vehicle?.features[0] && (
                        <span className="lp-cargo-pill lp-cargo-pill--soft">
                          {vehicle.features[0]}
                        </span>
                      )}
                    </div>

                    <div className="lp-capacity-wrap">
                      <div className="lp-capacity-labels">
                        <span>{fillPct}% filled</span>
                        <strong>
                          {journey.remainingCapacityKg} / {journey.capacityKg.toLocaleString("en-IN")} kg free
                        </strong>
                      </div>
                      <div className="lp-capacity-bar">
                        <span style={{ width: `${fillPct}%` }} />
                      </div>
                    </div>

                    <div className="lp-corridor-footer">
                      <div>
                        <span className="lp-fare-label">Est. shared fare</span>
                        <strong className="lp-fare-price">
                          {formatInr(journey.priceEstimate)}
                        </strong>
                      </div>
                      <Link className="lp-btn lp-btn--outline lp-btn--sm" to="/login">
                        {t("landing.requestSpace")} →
                      </Link>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>

        {/* HOW IT WORKS BANNER */}
        <section className="lp-container lp-section" id="how-it-works" aria-labelledby="how-title">
          <div className="lp-how-banner">
            <img
              src="/fieldfare-farmland-bg.jpg"
              alt=""
              className="lp-how-bg"
              aria-hidden="true"
            />
            <div className="lp-how-scrim" aria-hidden="true" />
            <div className="lp-how-content">
              <div className="lp-how-intro">
                <p className="lp-how-kicker">{t("landing.howKicker")}</p>
                <h2 id="how-title">{t("landing.howTitle")}</h2>
              </div>

              <div className="lp-how-steps">
                <div className="lp-how-connector" aria-hidden="true" />
                {steps.map((step) => (
                  <div className="lp-how-step" key={step.id}>
                    <span className="lp-how-icon" aria-hidden="true">
                      {step.icon}
                    </span>
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* REAL IMPACT SECTION */}
        <section className="lp-container lp-section" id="impact" aria-labelledby="impact-title">
          <div className="lp-impact-grid">
            <button
              type="button"
              className="lp-video-card"
              onClick={() => {
                setTourIndex(0);
                setTourOpen(true);
              }}
              aria-label="Open interactive Fieldfare walkthrough"
            >
              <img
                src="/fieldfare-truck-action.jpg"
                alt="Loaded farm produce truck driving along a sunlit rural road"
              />
              <div className="lp-video-scrim" aria-hidden="true" />
              <span className="lp-play-btn" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="8 5 20 12 8 19 8 5" />
                </svg>
              </span>
              <div className="lp-video-caption">
                <strong>{t("landing.videoCaption")}</strong>
                <span>({t("landing.videoSub")})</span>
              </div>
            </button>

            <div className="lp-impact-copy">
              <p className="lp-kicker">{t("landing.impactKicker")}</p>
              <h2 id="impact-title">{t("landing.impactTitle")}</h2>
              <div className="lp-impact-cards">
                {impacts.map((item) => (
                  <article className="lp-impact-card" key={item.title}>
                    <span className="lp-impact-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                    <h3>{item.title}</h3>
                    <p>{item.subtitle}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* BOTTOM DARK CTA */}
        <section className="lp-container lp-cta-wrap" aria-labelledby="cta-title">
          <div className="lp-cta">
            <svg className="lp-cta-contours" viewBox="0 0 420 180" fill="none" aria-hidden="true">
              <path d="M40 190 C 120 90, 260 65, 430 140" stroke="rgba(255,255,255,0.11)" strokeWidth="2" />
              <path d="M70 190 C 150 105, 275 82, 430 155" stroke="rgba(255,255,255,0.09)" strokeWidth="2" />
              <path d="M100 190 C 175 120, 290 100, 430 170" stroke="rgba(255,255,255,0.08)" strokeWidth="2" />
              <path d="M135 190 C 205 135, 310 118, 430 182" stroke="rgba(255,255,255,0.07)" strokeWidth="2" />
              <path d="M10 190 C 95 70, 245 45, 430 120" stroke="rgba(255,255,255,0.07)" strokeWidth="2" />
            </svg>
            <div className="lp-cta-copy">
              <p className="lp-cta-kicker">{t("landing.ctaKicker")}</p>
              <h2 id="cta-title">{t("landing.ctaTitle")}</h2>
              <p className="lp-cta-desc">{t("landing.ctaDesc")}</p>
            </div>
            <div className="lp-cta-actions">
              <Link className="lp-btn lp-btn--white lp-btn--lg" to="/login">
                {t("landing.ctaBtn")}
                <span className="lp-arrow" aria-hidden="true">→</span>
              </Link>
              <a
                className="lp-cta-apk"
                download="Fieldfare.apk"
                href={APK_URL}
                rel="noopener noreferrer"
              >
                {t("apk.downloadBtn")}
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="lp-footer">
        <div className="lp-container lp-footer-inner">
          <Link className="lp-brand" to="/" aria-label="Fieldfare home">
            <BrandMark />
          </Link>

          <nav className="lp-footer-links" aria-label="Footer links">
            <a href="#benefits">{t("landing.why")}</a>
            <a href="#routes">{t("landing.routes")}</a>
            <a href="#how-it-works">{t("landing.how")}</a>
            <Link to="/docs">{t("landing.docs")}</Link>
            <Link to="/login">{t("landing.signIn")}</Link>
          </nav>

          <a
            className="lp-store-badge"
            download="Fieldfare.apk"
            href={APK_URL}
            rel="noopener noreferrer"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M17.52 9.21c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1Zm-11.04 0c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1Zm11.41-3.17 1.99-3.44a.42.42 0 0 0-.15-.57.42.42 0 0 0-.57.15l-2.02 3.5A12.1 12.1 0 0 0 12 4.55c-1.85 0-3.59.4-5.14 1.13L4.84 2.18a.42.42 0 0 0-.57-.15.42.42 0 0 0-.15.57l1.99 3.44C2.73 7.88.45 11.31.1 15.35h23.8c-.35-4.04-2.63-7.47-6.01-9.31ZM6 18.5a1.5 1.5 0 0 0 3 0v-2H6v2Zm9 0a1.5 1.5 0 0 0 3 0v-2h-3v2Z" />
            </svg>
            <div>
              <span>GET IT ON</span>
              <strong>Android APK</strong>
            </div>
          </a>
        </div>
        <div className="lp-container lp-footer-note">
          <span>{t("landing.footerNote")}</span>
        </div>
      </footer>

      {/* INTERACTIVE WALKTHROUGH MODAL */}
      {tourOpen && (
        <div
          className="lp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lp-tour-title"
          onClick={() => setTourOpen(false)}
        >
          <div className="lp-modal" onClick={(e) => e.stopPropagation()}>
            <div className="lp-modal-head">
              <div>
                <span className="lp-kicker">{currentTour.badge}</span>
                <h3 id="lp-tour-title">
                  {currentTour.step} · {currentTour.title}
                </h3>
              </div>
              <button
                type="button"
                className="lp-modal-close"
                aria-label="Close walkthrough"
                onClick={() => setTourOpen(false)}
              >
                ×
              </button>
            </div>

            <div className="lp-tour-tabs" role="tablist">
              {tourSteps.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tourIndex === idx}
                  className={`lp-tour-tab${tourIndex === idx ? " lp-tour-tab--active" : ""}`}
                  onClick={() => setTourIndex(idx)}
                >
                  {item.step}. {item.title.split(" ").slice(0, 2).join(" ")}
                </button>
              ))}
            </div>

            <p className="lp-modal-desc">{currentTour.summary}</p>

            <div className="lp-modal-metrics">
              {currentTour.metrics.map((m) => (
                <div className="lp-modal-metric" key={m.label}>
                  <span>{m.label}</span>
                  <strong>{m.value}</strong>
                </div>
              ))}
            </div>

            <div className="lp-modal-foot">
              <button
                type="button"
                className="lp-btn lp-btn--outline lp-btn--sm"
                onClick={() =>
                  setTourIndex((i) => (i + 1) % tourSteps.length)
                }
              >
                {tourIndex < tourSteps.length - 1 ? "Next step →" : "Restart tour"}
              </button>
              <Link className="lp-btn lp-btn--primary lp-btn--sm" to="/login">
                Try the Workspace →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
