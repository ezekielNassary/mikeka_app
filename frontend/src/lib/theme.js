const STORAGE_KEY = 'mikeka-theme';

export const getStoredTheme = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {}
  const prefersLight = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches;
  return prefersLight ? 'light' : 'dark';
};

export const applyTheme = (theme) => {
  const light = theme === 'light';
  const root = document.documentElement;
  root.classList.toggle('light', light);
  root.style.colorScheme = light ? 'light' : 'dark';
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {}
};
