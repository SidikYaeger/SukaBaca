import React, { useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { X, History, Home, Upload, Search, LogOut, Crown, LogIn } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSubscription } from '../../context/SubscriptionContext';
import { useAnimatedPresence } from '../../hooks/useAnimatedPresence';
import { Button } from '../common/UIPrimitives';

export default function SidebarDrawer({ isOpen, onClose }) {
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuth();
  const { subscription, remainingQuota, isPro } = useSubscription();
  const { isMounted, isExiting } = useAnimatedPresence(isOpen, 190);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isMounted) return null;

  const navItems = [
    { label: 'Beranda', path: '/home', icon: Home },
    { label: 'Jelajahi Jurnal', path: '/search', icon: Search },
    { label: 'Dashboard Peneliti', path: '/upload', icon: Upload, requiresAuth: true },
    { label: 'Riwayat & Tersimpan', path: '/history', icon: History, requiresAuth: true },
  ];

  const closingAttr = isExiting ? { 'data-closing': '' } : {};

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Menu Navigasi">
      {/* Backdrop */}
      <div
        className="drawer-backdrop fixed inset-0 bg-academic-heading/40 backdrop-blur-[2px]"
        {...closingAttr}
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <aside
        className="drawer-panel relative w-72 max-w-[85vw] bg-academic-elevated shadow-soft-modal h-full flex flex-col justify-between p-5 z-10 border-r border-academic-border overscroll-contain overflow-y-auto"
        {...closingAttr}
      >
        <div className="space-y-6">
          {/* Brand Header */}
          <div className="flex items-center justify-between pb-4 border-b border-academic-border">
            <div className="flex items-center gap-2.5" translate="no">
              <img
                src="/Group 11.png"
                alt="Logo SukaBaca"
                width={28}
                height={28}
                className="h-7 w-auto object-contain"
              />
              <span className="font-extrabold text-lg text-academic-heading tracking-tight">
                Suka<span className="text-academic-primary">Baca</span>
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg border border-academic-border bg-academic-elevated text-academic-muted hover:text-academic-heading hover:bg-academic-canvas transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
              title="Tutup Menu"
              aria-label="Tutup Menu"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          {/* User Profile Card */}
          <div className="p-3.5 rounded-xl bg-academic-canvas border border-academic-border space-y-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-academic-primary text-white flex items-center justify-center font-bold text-xs font-sans shrink-0">
                {(user || 'T')[0].toUpperCase()}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold text-academic-heading truncate">
                  {user || 'Pengunjung'}
                </span>
                <span className="text-[11px] text-academic-muted">
                  {isAuthenticated ? 'Peneliti Aktif' : 'Belum masuk'}
                </span>
              </div>
            </div>

            {isAuthenticated && (
              <div className="pt-2.5 border-t border-academic-border flex items-center justify-between text-xs">
                <span className="text-academic-bodyMuted flex items-center gap-1.5 font-medium text-[11px]">
                  <Crown
                    size={13}
                    className={isPro ? 'text-academic-accent' : 'text-academic-muted'}
                    aria-hidden="true"
                  />
                  {subscription.plan}
                </span>
                <span
                  className={`font-sans font-semibold text-[11px] px-2 py-0.5 rounded-md ${
                    isPro
                      ? 'bg-academic-accentSoft text-academic-accentText'
                      : 'bg-academic-primarySoft text-academic-primaryHover'
                  }`}
                >
                  {isPro ? 'Unlimited' : `${remainingQuota} Tersisa`}
                </span>
              </div>
            )}
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1" aria-label="Navigasi Utama">
            {navItems.map((item) => {
              if (item.requiresAuth && !isAuthenticated) return null;
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35 ${
                      isActive
                        ? 'bg-academic-primarySoft text-academic-primaryHover'
                        : 'text-academic-body hover:bg-academic-subtle hover:text-academic-heading'
                    }`
                  }
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom Actions */}
        <div className="pt-4 border-t border-academic-border">
          {isAuthenticated ? (
            <Button
              variant="danger"
              size="sm"
              icon={LogOut}
              className="w-full"
              onClick={() => {
                logout();
                onClose();
                navigate('/home');
              }}
            >
              Keluar
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              icon={LogIn}
              className="w-full"
              onClick={() => {
                onClose();
                navigate('/login');
              }}
            >
              Masuk ke Akun
            </Button>
          )}
        </div>
      </aside>
    </div>
  );
}
