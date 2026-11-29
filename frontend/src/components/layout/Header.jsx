import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, ArrowRight, Crown, Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSubscription } from '../../context/SubscriptionContext';
import SidebarDrawer from './SidebarDrawer';
import { Button } from '../common/UIPrimitives';

export default function Header({ onMenuClick, showMenu = true }) {
  const { isAuthenticated, user, logout } = useAuth();
  const { subscription, remainingQuota, isPro } = useSubscription();
  const navigate = useNavigate();
  const [internalDrawerOpen, setInternalDrawerOpen] = useState(false);

  const handleOpenMenu = onMenuClick || (() => setInternalDrawerOpen(true));
  const useInternalDrawer = !onMenuClick && showMenu;

  return (
    <>
      <header className="w-full sticky top-0 z-40 bg-academic-elevated/85 backdrop-blur-md border-b border-academic-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Left: Menu Trigger + Brand Mark */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0">
            {showMenu && (
              <button
                type="button"
                onClick={handleOpenMenu}
                className="p-2 rounded-lg border border-academic-border bg-academic-elevated hover:bg-academic-canvas hover:border-academic-borderStrong text-academic-body hover:text-academic-heading transition-colors duration-150 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
                title="Buka Menu Navigasi"
                aria-label="Buka Menu Navigasi"
              >
                <Menu size={18} aria-hidden="true" />
              </button>
            )}

            <Link
              to="/home"
              translate="no"
              className="flex items-center gap-2.5 group cursor-pointer shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
            >
              <img
                src="/Group 11.png"
                alt="Logo SukaBaca"
                width={30}
                height={30}
                className="h-7 sm:h-8 w-auto object-contain transition-transform duration-150 group-hover:scale-105 shrink-0"
              />
              <span className="font-extrabold text-lg sm:text-xl tracking-tight text-academic-heading whitespace-nowrap">
                Suka<span className="text-academic-primary">Baca</span>
              </span>
            </Link>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
            {!isAuthenticated ? (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold text-academic-body hover:text-academic-heading hover:bg-academic-subtle transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold bg-academic-primary hover:bg-academic-primaryHover text-white shadow-soft-xs transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
                >
                  <span>Daftar Gratis</span>
                  <ArrowRight size={14} className="hidden sm:inline shrink-0" aria-hidden="true" />
                </Link>
              </>
            ) : (
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                {/* Subscription Quota Pill */}
                <Link
                  to="/upload"
                  className="hidden md:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-academic-canvas border border-academic-border hover:border-academic-borderStrong text-xs font-medium text-academic-heading transition-colors duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
                  title="Kelola Paket & Kuota"
                >
                  <Crown
                    size={13}
                    className={isPro ? 'text-academic-accent' : 'text-academic-muted'}
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-[11px] text-academic-body">
                    {subscription.plan}
                  </span>
                  <span
                    className={`font-sans text-[11px] font-semibold px-1.5 py-0.5 rounded-md ${
                      isPro
                        ? 'bg-academic-accentSoft text-academic-accentText'
                        : 'bg-academic-primarySoft text-academic-primaryHover'
                    }`}
                  >
                    {isPro ? 'Unlimited' : `${remainingQuota} Kuota`}
                  </span>
                </Link>

                {/* Scholar Dashboard Button */}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate('/upload')}
                  className="min-w-0"
                >
                  <span className="sm:hidden">Dashboard</span>
                  <span className="hidden sm:inline max-w-[160px] truncate">
                    Dashboard ({user || 'Peneliti'})
                  </span>
                </Button>

                {/* Logout Button */}
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate('/home');
                  }}
                  className="p-2 rounded-lg border border-transparent hover:border-academic-border hover:bg-red-50 text-academic-muted hover:text-red-600 transition-colors duration-150 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
                  title="Keluar"
                  aria-label="Keluar dari akun"
                >
                  <LogOut size={16} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {useInternalDrawer && (
        <SidebarDrawer
          isOpen={internalDrawerOpen}
          onClose={() => setInternalDrawerOpen(false)}
        />
      )}
    </>
  );
}
