import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { ThemeModeProvider } from './ThemeModeContext';
import { THEME_PREFERENCE_KEY, type ThemeMode } from './theme-mode-context';
import { useThemeMode } from '../hooks/useThemeMode';

function TestConsumer() {
  const { mode, isDarkMode, toggleTheme, setThemeMode } = useThemeMode();
  return (
    <>
      <output data-testid="theme">{mode}:{String(isDarkMode)}</output>
      <button onClick={toggleTheme}>Cambiar tema</button>
      <button onClick={() => setThemeMode('dark')}>Elegir oscuro</button>
      <button onClick={() => setThemeMode('light')}>Elegir claro</button>
    </>
  );
}

function renderTheme(defaultMode?: ThemeMode) {
  return render(<ThemeModeProvider defaultMode={defaultMode}><TestConsumer /></ThemeModeProvider>);
}

function expectTheme(mode: ThemeMode) {
  const dark = mode === 'dark';
  expect(screen.getByTestId('theme')).toHaveTextContent(`${mode}:${dark}`);
  expect(document.documentElement.classList.contains('dark-mode')).toBe(dark);
  expect(document.body.classList.contains('dark-mode')).toBe(dark);
  expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute('content', dark ? '#111827' : '#FFFFFF');
  expect(document.querySelector('meta[name="color-scheme"]')).toHaveAttribute('content', mode);
}

function dispatchStorage(key: string | null, storageArea: Storage = localStorage) {
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key, storageArea }));
  });
}

describe('Preferencia de tema', () => {
  const metadata = ['theme-color', 'color-scheme'];

  beforeEach(() => {
    localStorage.removeItem(THEME_PREFERENCE_KEY);
    localStorage.removeItem('theme');
    metadata.forEach((name) => {
      const meta = document.createElement('meta');
      meta.name = name;
      document.head.append(meta);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.classList.remove('dark-mode');
    document.body.classList.remove('dark-mode');
    metadata.forEach((name) => document.querySelector(`meta[name="${name}"]`)?.remove());
  });

  it('inicia en claro, ignora el modo del sistema y no escribe preferencias al montar', () => {
    const matchMedia = vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    localStorage.setItem('theme', 'dark');
    const setItem = vi.spyOn(Storage.prototype, 'setItem');

    renderTheme();

    expectTheme('light');
    expect(matchMedia).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.getItem(THEME_PREFERENCE_KEY)).toBeNull();
  });

  it('restaura una elección explícita y la prioriza sobre defaultMode', () => {
    localStorage.setItem(THEME_PREFERENCE_KEY, 'dark');
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    renderTheme('light');
    expectTheme('dark');
    expect(setItem).not.toHaveBeenCalled();
  });

  it('mantiene defaultMode como alternativa sin guardarlo', () => {
    renderTheme('dark');
    expectTheme('dark');
    expect(localStorage.getItem(THEME_PREFERENCE_KEY)).toBeNull();
  });

  it('guarda cada cambio del interruptor y actualiza el DOM y los metadatos', () => {
    renderTheme();
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar tema' }));
    expectTheme('dark');
    expect(localStorage.getItem(THEME_PREFERENCE_KEY)).toBe('dark');
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar tema' }));
    expectTheme('light');
    expect(localStorage.getItem(THEME_PREFERENCE_KEY)).toBe('light');
  });

  it('persiste una elección explícita aunque coincida con el modo inicial', () => {
    renderTheme();
    fireEvent.click(screen.getByRole('button', { name: 'Elegir claro' }));
    expect(localStorage.getItem(THEME_PREFERENCE_KEY)).toBe('light');
    fireEvent.click(screen.getByRole('button', { name: 'Elegir oscuro' }));
    expectTheme('dark');
    expect(localStorage.getItem(THEME_PREFERENCE_KEY)).toBe('dark');
  });

  it.each([THEME_PREFERENCE_KEY, null])('sincroniza otra pestaña y vuelve a claro cuando se limpia la clave (%s)', (key) => {
    renderTheme();
    localStorage.setItem(THEME_PREFERENCE_KEY, 'dark');
    dispatchStorage(THEME_PREFERENCE_KEY);
    expectTheme('dark');
    localStorage.removeItem(THEME_PREFERENCE_KEY);
    dispatchStorage(key);
    expectTheme('light');
    expect(localStorage.getItem(THEME_PREFERENCE_KEY)).toBeNull();
  });

  it('ignora el sessionStorage y eventos de la clave anterior', () => {
    renderTheme();
    localStorage.setItem(THEME_PREFERENCE_KEY, 'dark');
    dispatchStorage(THEME_PREFERENCE_KEY, sessionStorage);
    dispatchStorage('theme');
    expectTheme('light');
  });

  it('permite usar el interruptor aunque el navegador bloquee el almacenamiento', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Bloqueado'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Bloqueado'); });
    renderTheme();
    expectTheme('light');
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar tema' }));
    expectTheme('dark');
  });

  it('sigue indicando si el hook se usa fuera del provider', () => {
    expect(() => renderHook(() => useThemeMode())).toThrow('useThemeMode debe ser utilizado dentro de un ThemeModeProvider');
  });
});
