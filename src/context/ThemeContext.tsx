import React, { createContext, useContext, useState, useEffect } from "react";

type ContrastMode = "normal" | "high";

interface ThemeContextType {
  contrast: ContrastMode;
  toggleContrast: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
  contrast: "normal",
  toggleContrast: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [contrast, setContrast] = useState<ContrastMode>(() => {
    if (typeof window === "undefined") return "normal";
    try {
      return (localStorage.getItem("medo_contrast") as ContrastMode) || "normal";
    } catch {
      return "normal";
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (contrast === "high") {
      root.classList.add("high-contrast");
    } else {
      root.classList.remove("high-contrast");
    }
    try {
      localStorage.setItem("medo_contrast", contrast);
    } catch {}
  }, [contrast]);

  const toggleContrast = () => setContrast((prev) => (prev === "normal" ? "high" : "normal"));

  return (
    <ThemeContext.Provider value={{ contrast, toggleContrast }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
