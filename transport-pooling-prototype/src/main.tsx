import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { AuthProvider } from "./auth/AuthContext";
import { ToastProvider } from "./components/ToastContext";
import { PrototypeDataProvider } from "./data/PrototypeDataContext";
import { LanguageProvider } from "./i18n/LanguageContext";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <LanguageProvider>
      <ToastProvider>
        <AuthProvider>
          <PrototypeDataProvider>
            <App />
          </PrototypeDataProvider>
        </AuthProvider>
      </ToastProvider>
    </LanguageProvider>
  </React.StrictMode>,
);
