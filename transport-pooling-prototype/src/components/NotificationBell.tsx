import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePrototypeData } from "../data/PrototypeDataContext";
import { useLanguage } from "../i18n/LanguageContext";
import { formatDateTime } from "../utils/format";

export default function NotificationBell() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const {
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
  } = usePrototypeData();
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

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
    <div className="notification-wrapper" ref={wrapperRef}>
      <button
        aria-expanded={isOpen}
        aria-label={`Notifications (${unreadNotificationsCount} unread)`}
        className="notification-bell-btn"
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        <svg
          aria-hidden="true"
          fill="none"
          height="18"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.9"
          viewBox="0 0 24 24"
          width="18"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unreadNotificationsCount > 0 && (
          <span className="notification-badge">
            {unreadNotificationsCount > 99 ? "99+" : unreadNotificationsCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          aria-label="Notifications"
          className="notification-popover"
        >
          <header className="notification-popover-header">
            <div>
              <strong>{t("notifications.title")}</strong>
              <span>
                {unreadNotificationsCount} {t("notifications.unread")}
              </span>
            </div>
            {unreadNotificationsCount > 0 && (
              <button
                className="text-button"
                onClick={() => void markAllNotificationsRead()}
                type="button"
              >
                {t("notifications.markAll")}
              </button>
            )}
          </header>

          <div className="notification-list">
            {notifications.length === 0 ? (
              <p className="notification-empty">
                {t("notifications.empty")}
              </p>
            ) : (
              notifications.map((item) => (
                <article
                  className={`notification-item${item.read ? "" : " notification-item--unread"}`}
                  key={item.id}
                >
                  <button
                    className="notification-item-main"
                    onClick={() => {
                      if (!item.read) {
                        void markNotificationRead(item.id);
                      }
                      setIsOpen(false);
                      navigate(item.linkPath);
                    }}
                    type="button"
                  >
                    <div className="notification-item-top">
                      <strong>{item.title}</strong>
                      {!item.read && (
                        <span
                          aria-label="Unread"
                          className="notification-unread-dot"
                        />
                      )}
                    </div>
                    <p>{item.message}</p>
                    <span>{formatDateTime(item.createdAt)}</span>
                  </button>
                  <button
                    aria-label="Dismiss notification"
                    className="notification-delete-btn"
                    onClick={() => void deleteNotification(item.id)}
                    type="button"
                  >
                    ×
                  </button>
                </article>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
}
