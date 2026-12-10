import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { THEME_PREFERENCE_KEY, ThemeModeContext, type ThemeMode } from './theme-mode-context';

export interface ThemeModeProviderProps {
  children: ReactNode;
  defaultMode?: ThemeMode;
}

function readThemePreference(fallback: ThemeMode): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_PREFERENCE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Sin almacenamiento disponible se aplica el tema por defecto.
  }
  return fallback;
}

export function ThemeModeProvider({ children, defaultMode = 'light' }: ThemeModeProviderProps) {
  const [mode, setMode] = useState<ThemeMode>(() => readThemePreference(defaultMode));
  const currentMode = useRef(mode);

  useLayoutEffect(() => {
    const dark = mode === 'dark';
    document.documentElement.classList.toggle('dark-mode', dark);
    document.body.classList.toggle('dark-mode', dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111827' : '#FFFFFF');
    document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', mode);
  }, [mode]);

  useEffect(() => {
    function handleStorageChange(event: StorageEvent) {
      if (event.key !== THEME_PREFERENCE_KEY && event.key !== null) return;
      try {
        if (event.storageArea !== window.localStorage) return;
      } catch {
        return;
      }
      const next = readThemePreference(defaultMode);
      currentMode.current = next;
      setMode(next);
    }

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [defaultMode]);

  function setThemeMode(next: ThemeMode) {
    currentMode.current = next;
    setMode(next);
    try {
      window.localStorage.setItem(THEME_PREFERENCE_KEY, next);
    } catch {
      // La elección sigue activa en esta pestaña si no puede guardarse.
    }
  }

  function toggleTheme() {
    setThemeMode(currentMode.current === 'dark' ? 'light' : 'dark');
  }

  return (
    <ThemeModeContext.Provider value={{ mode, isDarkMode: mode === 'dark', toggleTheme, setThemeMode }}>
      {children}
    </ThemeModeContext.Provider>
  );
}

export { ThemeModeContext } from './theme-mode-context';
export type { ThemeMode, ThemeModeContextType } from './theme-mode-context';
export default ThemeModeProvider;
