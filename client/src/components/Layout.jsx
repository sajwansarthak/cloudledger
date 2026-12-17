import { Suspense } from 'react';
import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../context/auth.js';
import { LoadingState } from './ui.jsx';

export function Logo() {
  return (
    <span className="flex items-center gap-2 font-semibold tracking-tight">
      <img src="/favicon.svg" alt="" className="size-7" />
      CloudLedger
    </span>
  );
}

const NAV = [
  { to: '/', label: 'Overview', end: true },
  { to: '/projects', label: 'Projects' },
];

const navClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-accent-tint/60 text-ink' : 'text-ink-muted hover:bg-black/5 hover:text-ink'
  }`;

export function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen md:flex">
      {/* The aside stretches to the page height; its content stays pinned while scrolling. */}
      <aside className="border-b border-black/10 bg-surface md:w-60 md:shrink-0 md:border-r md:border-b-0">
        <div className="flex items-center justify-between gap-4 px-4 py-3 md:sticky md:top-0 md:h-screen md:flex-col md:items-stretch md:justify-start md:py-6">
          <div className="md:mb-8 md:px-3">
            <Logo />
          </div>
          <nav aria-label="Main" className="flex gap-1 md:flex-col">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="hidden md:mt-auto md:block md:px-3">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-ink-muted">{user.email}</p>
            <button type="button" className="btn btn-secondary mt-3 w-full" onClick={logout}>
              Log out
            </button>
          </div>
          <button type="button" className="btn btn-ghost md:hidden" onClick={logout}>
            Log out
          </button>
        </div>
      </aside>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">
        <Suspense fallback={<LoadingState />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
