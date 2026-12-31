import { createContext, useContext, useState, type ReactNode } from "react";
import type { User } from "../models";

interface RegisterPayload {
  name: string;
  phone: string;
  role: "farmer" | "driver";
  homeRegion: string;
  farmName?: string;
}

interface AuthContextValue {
  isAuthenticated: boolean;
  authenticatedUserId: string | null;
  authToken: string | null;
  mobileNumber: string;
  otpRequested: boolean;
  requestOtp: (mobileNumber: string) => Promise<void>;
  getPendingOtp: () => string;
  cancelOtp: () => void;
  verifyOtp: (otp: string) => Promise<boolean>;
  registerAccount: (payload: RegisterPayload) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(
  /\/$/,
  "",
);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authenticatedUserId, setAuthenticatedUserId] = useState<string | null>(
    () => localStorage.getItem("fieldfare-user-id"),
  );
  const [authToken, setAuthToken] = useState<string | null>(() =>
    localStorage.getItem("fieldfare-auth-token"),
  );
  const [mobileNumber, setMobileNumber] = useState("");
  const [pendingOtp, setPendingOtp] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);

  const isAuthenticated = Boolean(authenticatedUserId);

  async function requestOtp(number: string): Promise<void> {
    const response = await fetch(`${apiBaseUrl}/auth/request-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: number }),
    });
    const body = (await response.json().catch(() => null)) as {
      sent?: boolean;
      devOtp?: string;
      error?: string;
    } | null;

    if (!response.ok || !body?.sent) {
      throw new Error(body?.error ?? "Could not send OTP.");
    }

    setMobileNumber(number);
    setPendingOtp(body.devOtp ?? "");
    setOtpRequested(true);
    if (body.devOtp) {
      console.info(`[Fieldfare] OTP for +91 ${number}: ${body.devOtp}`);
    }
  }

  async function verifyOtp(otp: string): Promise<boolean> {
    const response = await fetch(`${apiBaseUrl}/auth/verify-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: mobileNumber, otp }),
    });
    const body = (await response.json().catch(() => null)) as {
      user?: User;
      sessionToken?: string;
      token?: string;
      error?: string;
    } | null;

    if (!response.ok || !body?.user) {
      throw new Error(
        body?.error ?? "That OTP does not match or has expired.",
      );
    }

    localStorage.setItem("fieldfare-user-id", body.user.id);
    if (body.sessionToken) {
      localStorage.setItem("fieldfare-session-token", body.sessionToken);
    }
    setAuthenticatedUserId(body.user.id);
    if (body.token) {
      localStorage.setItem("fieldfare-auth-token", body.token);
      setAuthToken(body.token);
    }
    setOtpRequested(false);
    setPendingOtp("");
    return true;
  }

  async function registerAccount(payload: RegisterPayload): Promise<User> {
    const response = await fetch(`${apiBaseUrl}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => null)) as {
      user?: User;
      token?: string;
      error?: string;
    } | null;

    if (!response.ok || !body?.user) {
      throw new Error(body?.error ?? "Could not create account.");
    }

    localStorage.setItem("fieldfare-user-id", body.user.id);
    setAuthenticatedUserId(body.user.id);
    if (body.token) {
      localStorage.setItem("fieldfare-auth-token", body.token);
      setAuthToken(body.token);
    }
    setOtpRequested(false);
    setPendingOtp("");
    return body.user;
  }

  function cancelOtp() {
    setMobileNumber("");
    setPendingOtp("");
    setOtpRequested(false);
  }

  function getPendingOtp(): string {
    return pendingOtp;
  }

  function logout() {
    const token = localStorage.getItem("fieldfare-session-token");
    if (token) {
      void fetch(`${apiBaseUrl}/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: token }),
      }).catch(() => {});
    }
    localStorage.removeItem("fieldfare-user-id");
    localStorage.removeItem("fieldfare-session-token");
    localStorage.removeItem("fieldfare-auth-token");
    setAuthenticatedUserId(null);
    setAuthToken(null);
    setMobileNumber("");
    setPendingOtp("");
    setOtpRequested(false);
  }

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        authenticatedUserId,
        authToken,
        mobileNumber,
        otpRequested,
        requestOtp,
        getPendingOtp,
        cancelOtp,
        verifyOtp,
        registerAccount,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
