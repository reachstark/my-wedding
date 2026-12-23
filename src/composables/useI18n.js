import { ref, computed } from "vue";
import { translations } from "@/locales/translations";

const STORAGE_KEY = "wedding-locale";

const getInitialLocale = () => {
  if (typeof window === "undefined") return "en";
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return saved === "km" ? "km" : "en";
};

const locale = ref(getInitialLocale());

const applyHtmlLang = (lang) => {
  if (typeof document !== "undefined") {
    document.documentElement.lang = lang === "km" ? "km" : "en";
  }
};

applyHtmlLang(locale.value);

const resolveKey = (dict, path) => {
  if (!dict || !path) return undefined;
  return path.split(".").reduce((acc, part) => {
    if (acc && Object.prototype.hasOwnProperty.call(acc, part)) {
      return acc[part];
    }
    return undefined;
  }, dict);
};

export const translate = (key, params = {}, targetLocale = locale.value) => {
  const activeDict = translations[targetLocale] || translations.en;
  let template = resolveKey(activeDict, key);
  if (template === undefined) {
    template = resolveKey(translations.en, key);
  }
  if (typeof template !== "string") {
    return key;
  }
  return template.replace(/\{(\w+)\}/g, (_, token) =>
    params[token] !== undefined ? String(params[token]) : `{${token}}`,
  );
};

export const formatModifiedDate = (value, targetLocale = locale.value) => {
  if (!value) return "";
  let dateObj = null;
  if (typeof value?.toDate === "function") {
    dateObj = value.toDate();
  } else if (typeof value?.seconds === "number") {
    dateObj = new Date(value.seconds * 1000);
  } else if (typeof value === "number" || typeof value === "string") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) dateObj = parsed;
  } else if (value instanceof Date) {
    dateObj = value;
  }

  if (!dateObj || Number.isNaN(dateObj.getTime())) return "";

  try {
    return new Intl.DateTimeFormat(targetLocale === "km" ? "km-KH" : "en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(dateObj);
  } catch {
    return dateObj.toLocaleString();
  }
};

export function useI18n() {
  const isKhmer = computed(() => locale.value === "km");

  const setLocale = (nextLocale) => {
    const normalized = nextLocale === "km" ? "km" : "en";
    locale.value = normalized;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, normalized);
    }
    applyHtmlLang(normalized);
  };

  const toggleLocale = () => {
    setLocale(locale.value === "km" ? "en" : "km");
  };

  const t = (key, params = {}) => translate(key, params, locale.value);

  const formatDate = (val) => formatModifiedDate(val, locale.value);

  return {
    locale,
    isKhmer,
    setLocale,
    toggleLocale,
    t,
    formatDate,
  };
}
