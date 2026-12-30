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
  mobileNumber: string;
  otpRequested: boolean;
  requestOtp: (mobileNumber: string) => void;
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
  const [mobileNumber, setMobileNumber] = useState("");
  const [pendingOtp, setPendingOtp] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);

  const isAuthenticated = Boolean(authenticatedUserId);

  function requestOtp(number: string) {
    const otp = String(Math.floor(100_000 + Math.random() * 900_000));
    setMobileNumber(number);
    setPendingOtp(otp);
    setOtpRequested(true);
    console.info(`[Fieldfare] OTP for +91 ${number}: ${otp}`);
  }

  async function verifyOtp(otp: string): Promise<boolean> {
    if (!pendingOtp || otp !== pendingOtp) return false;

    const response = await fetch(`${apiBaseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: mobileNumber }),
    });
    const body = (await response.json().catch(() => null)) as {
      user?: User;
      error?: string;
    } | null;

    if (!response.ok || !body?.user) {
      throw new Error(
        body?.error ?? "Could not find an account for this mobile number.",
      );
    }

    localStorage.setItem("fieldfare-user-id", body.user.id);
    setAuthenticatedUserId(body.user.id);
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
      error?: string;
    } | null;

    if (!response.ok || !body?.user) {
      throw new Error(body?.error ?? "Could not create account.");
    }

    localStorage.setItem("fieldfare-user-id", body.user.id);
    setAuthenticatedUserId(body.user.id);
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
    localStorage.removeItem("fieldfare-user-id");
    setAuthenticatedUserId(null);
    setMobileNumber("");
    setPendingOtp("");
    setOtpRequested(false);
  }

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        authenticatedUserId,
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
