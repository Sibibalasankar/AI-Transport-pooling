import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { usePrototypeData } from "../data/PrototypeDataContext";
import { useLanguage } from "../i18n/LanguageContext";
import LanguageToggle from "./LanguageToggle";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "F";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function ProfileMenu() {
  const navigate = useNavigate();
  const { currentFarmer, activeDriver, activeRole } = usePrototypeData();
  const { logout } = useAuth();
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const activeUser = activeRole === "farmer" ? currentFarmer : activeDriver;
  const activeName = activeUser?.name ?? "User";
  const activePhoto = activeUser?.photoUrl;

  useEffect(() => {
    if (!isOpen) return;
    function handleOutside(event: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [isOpen]);

  return (
    <div className="profile-menu-wrapper" ref={wrapperRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="profile-menu-trigger"
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        <span className="account-avatar" aria-hidden="true">
          {activePhoto ? (
            <img className="avatar-img" src={activePhoto} alt="" />
          ) : (
            getInitials(activeName)
          )}
        </span>
        <span className="account-name">{activeName}</span>
        <svg
          aria-hidden="true"
          className="profile-menu-chevron"
          fill="none"
          height="14"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.2"
          viewBox="0 0 24 24"
          width="14"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {isOpen && (
        <div className="profile-menu-popover" role="menu">
          <div className="profile-menu-summary">
            <strong>{activeName}</strong>
            <span>
              {activeRole === "driver"
                ? t("topbar.driverWorkspace")
                : t("topbar.farmerWorkspace")}
            </span>
          </div>

          <button
            className="profile-menu-item"
            role="menuitem"
            type="button"
            onClick={() => {
              setIsOpen(false);
              navigate("/profile");
            }}
          >
            {t("nav.profile")}
          </button>

          <div className="profile-menu-lang">
            <span>Language</span>
            <LanguageToggle />
          </div>

          <button
            className="profile-menu-item profile-menu-item--danger"
            role="menuitem"
            type="button"
            onClick={() => {
              setIsOpen(false);
              logout();
            }}
          >
            {t("topbar.signOut")}
          </button>
        </div>
      )}
    </div>
  );
}
