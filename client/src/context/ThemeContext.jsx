"use client";

import { createContext, useEffect, useRef, useSyncExternalStore } from "react";

const THEME_STORAGE_KEY = "safiri-smart-theme";
const ThemeContext = createContext(null);
const initialThemeState = { theme: "light", themeError: "" };
let themeState = initialThemeState;
const listeners = new Set();

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getThemeSnapshot() {
  return themeState;
}

function getServerThemeSnapshot() {
  return initialThemeState;
}

function updateThemeState(theme, themeError = "") {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  themeState = { theme, themeError };
  listeners.forEach((listener) => listener());
}

function normalizePreference(value) {
  return value === "light" || value === "dark" ? value : "system";
}

export function ThemeProvider({ children }) {
  const { theme, themeError } = useSyncExternalStore(
    subscribe,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );
  const preferenceRef = useRef("system");

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    function syncTheme(preferenceValue) {
      const preference = normalizePreference(preferenceValue);
      preferenceRef.current = preference;
      const nextTheme = preference === "system"
        ? (mediaQuery.matches ? "dark" : "light")
        : preference;
      updateThemeState(nextTheme);
    }

    try {
      syncTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
    } catch (error) {
      console.error("Could not read the SafiriSmart theme preference.", error);
      preferenceRef.current = "system";
      updateThemeState(
        mediaQuery.matches ? "dark" : "light",
        "Your theme preference could not be read; using system settings.",
      );
    }

    function handleSystemChange(event) {
      if (preferenceRef.current === "system") {
        updateThemeState(
          event.matches ? "dark" : "light",
          themeState.themeError,
        );
      }
    }

    function handleStorageChange(event) {
      if (event.key === THEME_STORAGE_KEY) {
        syncTheme(event.newValue);
      }
    }

    mediaQuery.addEventListener("change", handleSystemChange);
    window.addEventListener("storage", handleStorageChange);

    return () => {
      mediaQuery.removeEventListener("change", handleSystemChange);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    preferenceRef.current = nextTheme;
    updateThemeState(nextTheme);

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch (error) {
      console.error("Could not save the SafiriSmart theme preference.", error);
      updateThemeState(
        nextTheme,
        "Your theme changed but could not be saved in this browser.",
      );
    }
  }

  return (
    <ThemeContext.Provider value={{ theme, themeError, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export default ThemeContext;
