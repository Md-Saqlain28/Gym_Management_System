import { useEffect, useState } from 'react';

function getPreferredTheme() {
  const saved = localStorage.getItem('ironlog-theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export default function ThemeControl() {
  const [theme, setTheme] = useState(getPreferredTheme);
  useEffect(() => { document.documentElement.setAttribute('data-theme', theme); }, [theme]);
  const toggle = () => setTheme((current) => {
    const next = current === 'dark' ? 'light' : 'dark';
    localStorage.setItem('ironlog-theme', next);
    return next;
  });
  return <button className="theme-control" type="button" onClick={toggle} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} title="Toggle theme">{theme === 'dark' ? 'Light theme' : 'Dark theme'}</button>;
}
