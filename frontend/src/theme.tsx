import { createContext, useContext, type ReactNode } from "react";

type Theme = "dark" | "light";

// The Salesforce-style interface is light-only; the theme context is kept so existing callers still work.
const ThemeContext = createContext<{ theme: Theme; toggle: () => void }>({ theme: "light", toggle: () => undefined });

export function ThemeProvider({ children }: { children: ReactNode }) {
  return <ThemeContext.Provider value={{ theme: "light", toggle: () => undefined }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
