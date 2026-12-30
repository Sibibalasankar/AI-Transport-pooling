import { createContext, useContext, useState, type ReactNode } from "react";

interface AuthContextValue {
  isAuthenticated: boolean;
  mobileNumber: string;
  otpRequested: boolean;
  requestOtp: (mobileNumber: string) => void;
  getPendingOtp: () => string;
  cancelOtp: () => void;
  verifyOtp: (otp: string) => boolean;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [mobileNumber, setMobileNumber] = useState("");
  const [pendingOtp, setPendingOtp] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);

  function requestOtp(number: string) {
    const otp = String(Math.floor(100_000 + Math.random() * 900_000));
    setMobileNumber(number);
    setPendingOtp(otp);
    setOtpRequested(true);
    console.info(`[Fieldfare] OTP for +91 ${number}: ${otp}`);
  }

  function verifyOtp(otp: string): boolean {
    if (!pendingOtp || otp !== pendingOtp) return false;
    setIsAuthenticated(true);
    setOtpRequested(false);
    setPendingOtp("");
    return true;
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
    setIsAuthenticated(false);
    setMobileNumber("");
    setPendingOtp("");
    setOtpRequested(false);
  }

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        mobileNumber,
        otpRequested,
        requestOtp,
        getPendingOtp,
        cancelOtp,
        verifyOtp,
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
