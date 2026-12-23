import React from 'react';
import Header from './Header';
import FloatingBooks3D from '../home/FloatingBooks3D';

export default function AppShell({ children, showMenu = true }) {
  return (
    <div className="relative min-h-screen flex flex-col bg-academic-canvas text-academic-body font-sans selection:bg-academic-primary selection:text-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-academic-primary focus:text-white focus:text-xs focus:font-semibold focus:shadow-soft-modal focus:outline-none focus:ring-2 focus:ring-academic-primary/40"
      >
        Lewati ke konten utama
      </a>
      <FloatingBooks3D />
      <Header showMenu={showMenu} />
      <main id="main-content" tabIndex={-1} className="relative flex-1 flex flex-col focus:outline-none">
        {children}
      </main>
    </div>
  );
}
