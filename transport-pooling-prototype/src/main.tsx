import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { AuthProvider } from "./auth/AuthContext";
import { PrototypeDataProvider } from "./data/PrototypeDataContext";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AuthProvider>
      <PrototypeDataProvider>
        <App />
      </PrototypeDataProvider>
    </AuthProvider>
  </React.StrictMode>,
);
