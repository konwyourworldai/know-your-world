import { href } from '../lib/router';

const TABS = [
  { id: 'learn', label: 'Learn', icon: 'M4 5h16v3H4zM4 10.5h16v3H4zM4 16h10v3H4z' },
  { id: 'explore', label: 'Explore', icon: 'M12 2a10 10 0 100 20 10 10 0 000-20zm6.9 9h-3a15 15 0 00-1.3-5.6A8 8 0 0118.9 11zM12 4.1c.9 1.2 1.8 3.5 2 6.9H10c.2-3.4 1.1-5.7 2-6.9zM9.4 5.4A15 15 0 008.1 11h-3a8 8 0 014.3-5.6zM5.1 13h3a15 15 0 001.3 5.6A8 8 0 015.1 13zM12 19.9c-.9-1.2-1.8-3.5-2-6.9h4c-.2 3.4-1.1 5.7-2 6.9zm2.6-1.3a15 15 0 001.3-5.6h3a8 8 0 01-4.3 5.6z' },
];

export function TabBar({ active }: { active: string }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((t) => (
        <a key={t.id} href={href(t.id === 'learn' ? '' : t.id)} className={active === t.id ? 'on' : ''} aria-current={active === t.id ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
            <path d={t.icon} fill="currentColor" />
          </svg>
          <span>{t.label}</span>
        </a>
      ))}
    </nav>
  );
}
