"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

type Theme = "light" | "dark";
const THEME_STORAGE_KEY = "mente-do-reolo-theme";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    let initialTheme: Theme = "light";
    try {
      const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (storedTheme === "dark" || storedTheme === "light") initialTheme = storedTheme;
    } catch {
      // Theme still works for this session if local storage is unavailable.
    }
    document.documentElement.dataset.theme = initialTheme;
    setTheme(initialTheme);
  }, []);

  function toggleTheme() {
    const nextTheme: Theme = theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = nextTheme;
    setTheme(nextTheme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Keep the in-memory choice even when the browser blocks persistence.
    }
  }

  const nextLabel = theme === "light" ? "escuro" : "claro";

  return (
    <button
      className="theme-toggle-fab"
      type="button"
      onClick={toggleTheme}
      aria-label={"Ativar tema " + nextLabel}
      aria-pressed={theme === "dark"}
      title={"Ativar tema " + nextLabel}
    >
      {theme === "light" ? <Moon size={17} strokeWidth={1.9} /> : <Sun size={17} strokeWidth={1.9} />}
      <span>{theme === "light" ? "Tema escuro" : "Tema claro"}</span>
    </button>
  );
}
