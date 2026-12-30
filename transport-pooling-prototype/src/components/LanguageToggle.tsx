import { useLanguage } from "../i18n/LanguageContext";

export default function LanguageToggle() {
  const { lang, setLang } = useLanguage();

  return (
    <div className="role-switcher" role="group" aria-label="Language">
      <button
        type="button"
        className={`role-switch-btn${lang === "en" ? " role-switch-btn--active" : ""}`}
        onClick={() => setLang("en")}
      >
        EN
      </button>
      <button
        type="button"
        className={`role-switch-btn${lang === "ta" ? " role-switch-btn--active" : ""}`}
        onClick={() => setLang("ta")}
      >
        தமிழ்
      </button>
    </div>
  );
}
