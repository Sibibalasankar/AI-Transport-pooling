import { Link } from "react-router-dom";
import LanguageToggle from "../components/LanguageToggle";
import { useLanguage } from "../i18n/LanguageContext";

const benefits = [
  {
    icon: "₹",
    title: "Split transport costs",
    description: "Share a vehicle and make each trip more affordable.",
  },
  {
    icon: "↗",
    title: "Share vehicle capacity",
    description: "Find room on routes already heading your way.",
  },
  {
    icon: "✓",
    title: "Travel securely",
    description: "Keep journey details and trip updates in one place.",
  },
  {
    icon: "♧",
    title: "Support farmers",
    description: "Help fresh produce reach markets with fewer empty trips.",
  },
];

const steps = [
  {
    number: "01",
    title: "Add your harvest",
    description: "Tell us what you’re moving and when it needs to travel.",
  },
  {
    number: "02",
    title: "Find shared transport",
    description: "Browse available journeys, spare capacity, and estimated rates.",
  },
  {
    number: "03",
    title: "Follow the journey",
    description: "Keep bookings and trip updates together in your workspace.",
  },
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

export default function LandingPage() {
  const { t } = useLanguage();
  return (
    <div className="landing-page">
      <header className="landing-header">
        <Link className="brand" to="/" aria-label="Fieldfare home">
          <BrandMark />
          {t("brand.name")}
        </Link>
        <nav className="landing-nav" aria-label="Main navigation">
          <a href="#benefits">{t("landing.why")}</a>
          <a href="#how-it-works">{t("landing.how")}</a>
          <Link to="/docs">Docs</Link>
          <LanguageToggle />
          <Link className="button button--quiet landing-sign-in" to="/login">
            {t("landing.signIn")}
          </Link>
        </nav>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-copy">
            <p className="eyebrow">{t("landing.eyebrow")}</p>
            <h1>
              {t("landing.heroTitle")} <span>{t("landing.heroHighlight")}</span>
            </h1>
            <p className="landing-description">
              {t("landing.heroDesc")}
            </p>
            <div className="landing-actions">
              <Link className="button landing-primary" to="/login">
                {t("landing.getStarted")} <span aria-hidden="true">→</span>
              </Link>
              <a
                className="button button--quiet"
                download="Fieldfare.apk"
                href="https://github.com/Sibibalasankar/AI-Transport-pooling/releases/latest/download/Fieldfare.apk"
                rel="noopener noreferrer"
              >
                {t("apk.downloadBtn")}
              </a>
              <a className="landing-secondary" href="#how-it-works">
                {t("landing.seeHow")}
              </a>
            </div>
            <div className="landing-trust">
              <span aria-hidden="true">✓</span>
              {t("landing.trust")}
            </div>
          </div>
          <figure className="landing-visual">
            <img
              src="/fieldfare-landing-wide.png"
              alt="A farmer arranging a shared produce journey, with a truck on its way to market"
              fetchPriority="high"
            />
          </figure>
        </section>

        <section className="apk-banner" aria-label="Android app download">
          <div className="apk-banner-copy">
            <span className="apk-badge">{t("apk.badge")}</span>
            <strong>{t("apk.hookTitle")}</strong>
            <span>{t("apk.hookCopy")}</span>
          </div>
          <a
            className="apk-download-btn"
            download="Fieldfare.apk"
            href="https://github.com/Sibibalasankar/AI-Transport-pooling/releases/latest/download/Fieldfare.apk"
            rel="noopener noreferrer"
          >
            <svg
              aria-hidden="true"
              fill="none"
              height="15"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.1"
              viewBox="0 0 24 24"
              width="15"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" x2="12" y1="15" y2="3" />
            </svg>
            {t("apk.downloadBtn")}
          </a>
        </section>

        <section
          className="landing-benefits landing-section"
          id="benefits"
          aria-labelledby="benefits-title"
        >
          <div className="landing-section-heading">
            <p className="eyebrow">More from every trip</p>
            <h2 id="benefits-title">A better way to move your harvest</h2>
          </div>
          <div className="landing-benefit-grid">
            {benefits.map((benefit) => (
              <article className="landing-benefit" key={benefit.title}>
                <span className="landing-benefit-icon" aria-hidden="true">
                  {benefit.icon}
                </span>
                <h3>{benefit.title}</h3>
                <p>{benefit.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          className="landing-process landing-section"
          id="how-it-works"
          aria-labelledby="process-title"
        >
          <div className="landing-section-heading">
            <p className="eyebrow">From farm to market</p>
            <h2 id="process-title">Three steps to a shared journey</h2>
          </div>
          <div className="landing-step-grid">
            {steps.map((step) => (
              <article className="landing-step" key={step.number}>
                <span>{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-cta" aria-labelledby="cta-title">
          <div>
            <p className="eyebrow">Your next journey starts here</p>
            <h2 id="cta-title">Let’s get your harvest moving.</h2>
          </div>
          <Link className="button landing-primary" to="/login">
            Continue with mobile <span aria-hidden="true">→</span>
          </Link>
        </section>
      </main>

      <footer className="landing-footer">
        <Link className="brand" to="/" aria-label="Fieldfare home">
          <BrandMark />
          Fieldfare
        </Link>
        <span>
          Prototype experience · Sample journeys and prices · No SMS is sent
        </span>
      </footer>
    </div>
  );
}
