import { useLanguage } from "../i18n/LanguageContext";
import { statusLabel } from "../utils/format";

export default function StatusPill({ status }: { status: string }) {
  const { t } = useLanguage();
  const key = `status.${status}`;
  const translated = t(key);
  return (
    <span className={`status-pill status-pill--${status}`}>
      {translated === key ? statusLabel(status) : translated}
    </span>
  );
}
