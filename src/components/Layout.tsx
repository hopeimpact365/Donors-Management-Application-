import { useState } from 'react';
import {
  Bell,
  HeartHandshake,
  History,
  Home,
  Leaf,
  LogOut,
  Menu,
  MessageCircle,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { HOPE_ORG } from '../lib/catalog';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: Home },
  { to: '/donate', label: 'Donate', icon: HeartHandshake },
  { to: '/donations', label: 'My Giving', icon: History },
  { to: '/causes', label: 'Causes', icon: Leaf },
  { to: '/impact', label: 'Impact & Stories', icon: Sparkles },
  { to: '/communication', label: 'Connect', icon: MessageCircle },
];

export function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <Link to="/dashboard" className="inline-flex items-center gap-3 no-print">
      <img
        src="/assets/logo.jpeg"
        alt="Hope Foundation"
        className="h-10 w-10 rounded-xl object-cover border border-white/25 bg-white shadow-sm"
      />
      <div>
        <div
          className={`font-bold text-base leading-tight ${
            light ? 'text-white' : 'text-[#0f3d2e]'
          }`}
        >
          {HOPE_ORG.name}
        </div>
        <div
          className={`text-[11px] font-medium tracking-wide ${
            light ? 'text-emerald-200/85' : 'text-[#4c695b]'
          }`}
        >
          Donor Portal
        </div>
      </div>
    </Link>
  );
}

export function ProtectedRoute() {
  const { token, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f7f4] text-[#0f3d2e] font-medium">
        Loading Hope Foundation Donor Portal...
      </div>
    );
  }
  if (!token) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }
  return <Outlet />;
}

export function PublicShell() {
  return (
    <div className="min-h-screen flex flex-col bg-[#f5f7f4]">
      <header className="bottle-gradient text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <BrandMark light />
          <div className="flex items-center gap-4 text-sm">
            <Link to="/register" className="text-emerald-100 hover:text-white font-medium">
              Create Account
            </Link>
            <Link
              to="/login"
              className="rounded-lg bg-white/15 hover:bg-white/25 px-3.5 py-1.5 font-semibold text-white transition"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="bg-[#092a1f] text-emerald-100/80 text-xs py-5 px-4 text-center">
        {HOPE_ORG.name} · {HOPE_ORG.phone} · {HOPE_ORG.email} · {HOPE_ORG.website}
      </footer>
    </div>
  );
}

export function AppShell() {
  const { donor, unreadNotifications, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f7f4]">
      <header className="no-print sticky top-0 z-30 bottle-gradient text-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandMark light />

          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition ${
                      isActive
                        ? 'bg-white/18 text-white shadow-sm'
                        : 'text-emerald-100/85 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <Icon size={16} />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/communication/notifications"
              className="relative inline-flex items-center justify-center h-10 w-10 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
              aria-label="Notifications"
            >
              <Bell size={18} />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[#c89b3c] text-[#092a1f] text-[11px] font-bold flex items-center justify-center">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </Link>

            <Link
              to="/profile"
              className="hidden sm:inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-sm font-medium text-white transition"
            >
              <UserRound size={16} />
              <span className="max-w-[130px] truncate">{donor?.full_name || 'Donor'}</span>
            </Link>

            <button
              type="button"
              onClick={logout}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-red-500/25 px-3 py-2 text-sm font-medium text-emerald-100 hover:text-white transition cursor-pointer"
              title="Sign out"
            >
              <LogOut size={16} />
              <span className="hidden xl:inline">Sign out</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden inline-flex items-center justify-center h-10 w-10 rounded-xl bg-white/10 text-white"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-white/10 bg-[#0b2f23] px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2.5 rounded-xl text-sm font-medium ${
                    isActive ? 'bg-white/18 text-white' : 'text-emerald-100/90'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <NavLink
              to="/profile"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm font-medium text-emerald-100/90"
            >
              My Profile &amp; Preferences
            </NavLink>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                logout();
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-red-200"
            >
              Sign out
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7 pb-24 lg:pb-10">
        <Outlet />
      </main>

      <nav
        aria-label="Mobile Navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#d6e2db] grid grid-cols-5 py-1.5"
      >
        {[
          { to: '/dashboard', label: 'Home', icon: Home },
          { to: '/donate', label: 'Donate', icon: HeartHandshake },
          { to: '/donations', label: 'Giving', icon: History },
          { to: '/causes', label: 'Causes', icon: Leaf },
          { to: '/communication', label: 'Connect', icon: MessageCircle },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium ${
                  isActive ? 'text-[#0f3d2e] font-bold' : 'text-[#5a7367]'
                }`
              }
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <footer className="no-print bg-[#092a1f] text-emerald-100/85 border-t border-[#144735] mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div>
            <div className="flex items-center gap-3">
              <img
                src="/assets/logo.jpeg"
                alt="Hope Foundation"
                className="h-9 w-9 rounded-lg object-cover bg-white"
              />
            <div>
              <div className="font-bold text-white">{HOPE_ORG.name}</div>
              <div className="text-xs text-emerald-200/80">{HOPE_ORG.tagline}</div>
            </div>
          </div>
          <p className="mt-3 text-xs text-emerald-100/75 leading-relaxed">
            Supporting education, healthcare, clean water, and community nutrition.
          </p>
        </div>
          <div className="space-y-1.5 text-xs">
            <div className="font-semibold text-white uppercase tracking-wider text-[11px]">
              Donor Care &amp; Contact
            </div>
            <div>Phone: {HOPE_ORG.phone}</div>
            <div>Email: {HOPE_ORG.email}</div>
            <div>
              Website:{' '}
              <a
                href={HOPE_ORG.websiteUrl}
                target="_blank"
                rel="noreferrer"
                className="underline text-emerald-200 hover:text-white"
              >
                {HOPE_ORG.website}
              </a>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 items-start md:justify-end text-xs">
            <Link to="/causes" className="hover:text-white">
              Causes
            </Link>
            <Link to="/impact" className="hover:text-white">
              Impact &amp; Stories
            </Link>
            <Link to="/communication/contact" className="hover:text-white">
              Contact NGO
            </Link>
            <Link to="/privacy" className="hover:text-white">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-white">
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
