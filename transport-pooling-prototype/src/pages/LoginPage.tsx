import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import LanguageToggle from "../components/LanguageToggle";
import { useLanguage } from "../i18n/LanguageContext";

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

export default function LoginPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const {
    mobileNumber,
    otpRequested,
    requestOtp,
    getPendingOtp,
    cancelOtp,
    verifyOtp,
    registerAccount,
  } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [mobile, setMobile] = useState(mobileNumber);
  const [otp, setOtp] = useState("");
  const [regRole, setRegRole] = useState<"farmer" | "driver">("farmer");
  const [regName, setRegName] = useState("");
  const [regRegion, setRegRegion] = useState("");
  const [regFarm, setRegFarm] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState("");
  const [autoFillEnabled, setAutoFillEnabled] = useState(false);

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsCreating(true);
    try {
      await registerAccount({
        name: regName.trim(),
        phone: mobile,
        role: regRole,
        homeRegion: regRegion.trim(),
        ...(regRole === "farmer" ? { farmName: regFarm.trim() } : {}),
      });
      navigate("/", { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create your account.",
      );
    } finally {
      setIsCreating(false);
    }
  }

  async function handleRequestOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await requestOtp(mobile);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not request OTP.",
      );
    }
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      if (await verifyOtp(otp)) {
        navigate("/", { replace: true });
        return;
      }
      setError(
        "That OTP does not match. Check the browser console and try again.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not verify your mobile number.",
      );
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story">
        <a className="brand" href="/" aria-label="Fieldfare home">
          <BrandMark />
          Fieldfare
        </a>
        <div className="auth-story-copy">
          <p className="eyebrow">Good journeys, shared</p>
          <h1>Move your harvest, together.</h1>
          <p>
            Find spare room on trusted routes, connect with transport
            providers, and make every trip work harder.
          </p>
          <div className="auth-route-illustration" aria-hidden="true">
            <span className="auth-route-line" />
            <span className="auth-route-stop auth-route-stop--one" />
            <span className="auth-route-stop auth-route-stop--two" />
            <span className="auth-route-stop auth-route-stop--three" />
            <div className="auth-route-labels">
              <span>Farm</span>
              <span>Collection</span>
              <span>Market</span>
            </div>
          </div>
        </div>
        <span className="auth-footnote">
          A farmer-first transport pooling prototype
        </span>
      </section>

      <section className="auth-panel" aria-labelledby="login-title">
        <div className="auth-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <p className="eyebrow" style={{ margin: 0 }}>{t("login.access")}</p>
            <LanguageToggle />
          </div>
          <h2 id="login-title">
            {mode === "register"
              ? "Create account"
              : otpRequested
                ? t("login.verifyTitle")
                : t("login.welcome")}
          </h2>
          <p className="auth-description">
            {mode === "register"
              ? "Register as a farmer or transport driver."
              : otpRequested
                ? t("login.verifyDesc", { phone: mobileNumber })
                : t("login.welcomeDesc")}
          </p>

          {mode === "register" ? (
            <form className="auth-form" onSubmit={handleRegister}>
              <div className="role-switcher" role="group" aria-label="Account role">
                <button
                  type="button"
                  className={`role-switch-btn${regRole === "farmer" ? " role-switch-btn--active" : ""}`}
                  onClick={() => setRegRole("farmer")}
                >
                  {t("login.farmer")}
                </button>
                <button
                  type="button"
                  className={`role-switch-btn${regRole === "driver" ? " role-switch-btn--active" : ""}`}
                  onClick={() => setRegRole("driver")}
                >
                  {t("login.driver")}
                </button>
              </div>
              <label htmlFor="reg-name">Full name</label>
              <input
                id="reg-name"
                required
                placeholder="e.g. Karthik R"
                value={regName}
                onChange={(event) => setRegName(event.target.value)}
              />
              <label htmlFor="reg-mobile">{t("login.mobileLabel")}</label>
              <div className="mobile-input">
                <span aria-hidden="true">+91</span>
                <input
                  id="reg-mobile"
                  inputMode="numeric"
                  maxLength={10}
                  minLength={10}
                  pattern="[0-9]{10}"
                  placeholder={t("login.mobilePlaceholder")}
                  required
                  type="tel"
                  value={mobile}
                  onChange={(event) =>
                    setMobile(event.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                />
              </div>
              <label htmlFor="reg-region">Home region</label>
              <input
                id="reg-region"
                required
                placeholder="e.g. Thanjavur"
                value={regRegion}
                onChange={(event) => setRegRegion(event.target.value)}
              />
              {regRole === "farmer" && (
                <>
                  <label htmlFor="reg-farm">Farm name</label>
                  <input
                    id="reg-farm"
                    required
                    placeholder="e.g. Cauvery Greens"
                    value={regFarm}
                    onChange={(event) => setRegFarm(event.target.value)}
                  />
                </>
              )}
              <button
                className="button auth-submit"
                disabled={isCreating}
                type="submit"
              >
                {isCreating ? "Creating…" : "Create account"}
              </button>
              <button
                className="text-button"
                type="button"
                onClick={() => {
                  setError("");
                  setMode("login");
                }}
              >
                Already have an account? Sign in
              </button>
            </form>
          ) : !otpRequested ? (
            <form className="auth-form" onSubmit={handleRequestOtp}>
              <label htmlFor="mobile-number">{t("login.mobileLabel")}</label>
              <div className="mobile-input">
                <span aria-hidden="true">+91</span>
                <input
                  autoComplete="tel-national"
                  id="mobile-number"
                  inputMode="numeric"
                  maxLength={10}
                  minLength={10}
                  name="mobile"
                  pattern="[0-9]{10}"
                  placeholder={t("login.mobilePlaceholder")}
                  required
                  type="tel"
                  value={mobile}
                  onChange={(event) =>
                    setMobile(event.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                />
              </div>
              <button className="button auth-submit" type="submit">
                {t("login.getOtp")}
              </button>
            </form>
          ) : (
            <form className="auth-form" onSubmit={handleVerifyOtp}>
              <label htmlFor="one-time-code">{t("login.otpLabel")}</label>
              <input
                autoComplete="one-time-code"
                autoFocus
                id="one-time-code"
                inputMode="numeric"
                maxLength={6}
                minLength={6}
                name="otp"
                pattern="[0-9]{6}"
                placeholder={t("login.otpPlaceholder")}
                required
                type="text"
                value={otp}
                onChange={(event) =>
                  setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
              />
              <label className="otp-autofill-toggle">
                <input
                  checked={autoFillEnabled}
                  onChange={(event) => {
                    const enabled = event.target.checked;
                    setAutoFillEnabled(enabled);
                    setOtp(enabled ? getPendingOtp() : "");
                  }}
                  type="checkbox"
                />
                <span>{t("login.autofill")}</span>
              </label>
              <button className="button auth-submit" type="submit">
                {t("login.verifyBtn")}
              </button>
              <button
                className="text-button"
                type="button"
                onClick={() => {
                  setError("");
                  setOtp("");
                  setMobile("");
                  setAutoFillEnabled(false);
                  cancelOtp();
                }}
              >
                {t("login.differentNum")}
              </button>
            </form>
          )}

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          {mode === "login" && !otpRequested && (
            <div
              className="auth-prototype-note role-action-row"
              role="group"
              aria-label="Quick fill role"
            >
              <button
                type="button"
                className="text-button"
                onClick={() => setMobile("9876543210")}
              >
                {t("login.farmer")}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                className="text-button"
                onClick={() => setMobile("9876510384")}
              >
                {t("login.driver")}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setError("");
                  setMode("register");
                }}
              >
                Create account
              </button>
            </div>
          )}

          <div className="apk-login-pill">
            <span>{t("apk.hookTitle")}</span>
            <a
              className="apk-download-btn"
              download="Fieldfare.apk"
              href="https://github.com/Sibibalasankar/AI-Transport-pooling/releases/latest/download/Fieldfare.apk"
              rel="noopener noreferrer"
            >
              {t("apk.downloadBtn")}
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
