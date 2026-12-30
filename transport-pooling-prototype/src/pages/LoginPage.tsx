import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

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
  const {
    mobileNumber,
    otpRequested,
    requestOtp,
    getPendingOtp,
    cancelOtp,
    verifyOtp,
  } = useAuth();
  const [mobile, setMobile] = useState(mobileNumber);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [autoFillEnabled, setAutoFillEnabled] = useState(false);

  function handleRequestOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    requestOtp(mobile);
  }

  function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (verifyOtp(otp)) {
      navigate("/", { replace: true });
      return;
    }
    setError("That OTP does not match. Check the browser console and try again.");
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
          <p className="eyebrow">Farmer &amp; provider access</p>
          <h2 id="login-title">
            {otpRequested ? "Verify your number" : "Welcome back"}
          </h2>
          <p className="auth-description">
            {otpRequested
              ? `Enter the one-time code generated for +91 ${mobileNumber}.`
              : "Sign in with your mobile number to manage loads and journeys."}
          </p>

          {!otpRequested ? (
            <form className="auth-form" onSubmit={handleRequestOtp}>
              <label htmlFor="mobile-number">Mobile number</label>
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
                  placeholder="10-digit mobile number"
                  required
                  type="tel"
                  value={mobile}
                  onChange={(event) =>
                    setMobile(event.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                />
              </div>
              <button className="button auth-submit" type="submit">
                Get OTP
              </button>
            </form>
          ) : (
            <form className="auth-form" onSubmit={handleVerifyOtp}>
              <label htmlFor="one-time-code">One-time password</label>
              <input
                autoComplete="one-time-code"
                autoFocus
                id="one-time-code"
                inputMode="numeric"
                maxLength={6}
                minLength={6}
                name="otp"
                pattern="[0-9]{6}"
                placeholder="Enter 6-digit OTP"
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
                <span>Auto-fill the generated OTP</span>
              </label>
              <button className="button auth-submit" type="submit">
                Verify &amp; continue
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
                Use a different number
              </button>
            </form>
          )}

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <p className="auth-prototype-note" role="status">
            Prototype sign-in only. No SMS is sent. The OTP is printed in the
            browser&apos;s developer console.
          </p>
        </div>
      </section>
    </main>
  );
}
