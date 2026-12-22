import { ref } from "vue";

const isDark = ref(false);
let isInitialized = false;

const applyTheme = (dark) => {
  isDark.value = dark;
  if (dark) {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
};

/**
 * Shared light/dark theme state synchronized with localStorage and html.dark.
 */
export function useTheme() {
  if (!isInitialized && typeof window !== "undefined") {
    const prefersDark =
      localStorage.theme === "dark" ||
      (!("theme" in localStorage) &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    applyTheme(prefersDark);
    isInitialized = true;
  }

  const toggleTheme = () => {
    const next = !isDark.value;
    applyTheme(next);
    localStorage.theme = next ? "dark" : "light";
  };

  return { isDark, toggleTheme };
}
