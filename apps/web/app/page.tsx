import { BackendStatus } from '../src/features/system-health/components/backend-status';
import { IdentitySessionPanel } from '../src/features/identity/components/identity-session-panel';

export default function HomePage() {
  return (
    <div className="site-shell">
      <header className="site-header">
        <a
          className="brand-lockup"
          href="/"
          aria-label="Farmer Transport Pooling home"
        >
          <span className="brand-mark" aria-hidden="true" />
          <span>Farmer Transport Pooling</span>
        </a>
        <span className="header-note">Secure account access</span>
      </header>

      <main className="page-main">
        <section className="hero-grid" aria-labelledby="welcome-heading">
          <div className="hero-copy">
            <p className="eyebrow">A better way to move harvests</p>
            <h1 id="welcome-heading">Your transport account, all together.</h1>
            <p className="hero-description">
              Sign in to your farmer, driver, or transport provider account.
              Your details and sessions stay protected.
            </p>
            <div className="route-illustration" aria-hidden="true">
              <span className="route-line" />
              <span className="route-stop route-stop--one" />
              <span className="route-stop route-stop--two" />
              <span className="route-stop route-stop--three" />
              <div className="illustration-caption">
                <span>Farm</span>
                <span>Collection</span>
                <span>Market</span>
              </div>
            </div>
          </div>
          <div className="hero-form">
            <IdentitySessionPanel />
          </div>
        </section>
        <BackendStatus />
      </main>

      <footer className="site-footer">
        Farmer Transport Pooling · Secure sign-in
      </footer>
    </div>
  );
}
