import { useI18n } from "../i18n/context";
import type { Locale } from "../i18n/translations";

export default function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();

  return (
    <div className="lang-switcher">
      {(["en", "zh"] as Locale[]).map((loc) => (
        <button
          key={loc}
          type="button"
          className={locale === loc ? "lang-btn active" : "lang-btn"}
          onClick={() => setLocale(loc)}
        >
          {loc === "en" ? t("langEn") : t("langZh")}
        </button>
      ))}
    </div>
  );
}
