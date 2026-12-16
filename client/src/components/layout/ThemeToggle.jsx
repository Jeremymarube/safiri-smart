"use client";

import Icon from "../ui/Icon";
import useTheme from "../../hooks/useTheme";

export default function ThemeToggle() {
  const { theme, themeError, toggleTheme } = useTheme();
  const nextTheme = theme === "dark" ? "light" : "dark";

  return (
    <button
      aria-label={`Switch to ${nextTheme} mode`}
      aria-pressed={theme === "dark"}
      className="theme-toggle"
      onClick={toggleTheme}
      title={`Switch to ${nextTheme} mode`}
      type="button"
    >
      <Icon name={theme === "dark" ? "sun" : "moon"} size={18} />
      <span className="sr-only" aria-live="polite">{themeError}</span>
    </button>
  );
}
