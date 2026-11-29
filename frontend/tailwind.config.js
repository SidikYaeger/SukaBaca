import { THEME_TOKENS } from './src/config/theme.tokens.js';

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        academic: {
          canvas: THEME_TOKENS.colors.canvas,
          elevated: THEME_TOKENS.colors.elevated,
          subtle: THEME_TOKENS.colors.subtle,
          border: THEME_TOKENS.colors.border,
          borderStrong: THEME_TOKENS.colors.borderStrong,
          primary: THEME_TOKENS.colors.primary,
          primaryHover: THEME_TOKENS.colors.primaryHover,
          primaryActive: THEME_TOKENS.colors.primaryActive,
          primarySoft: THEME_TOKENS.colors.primarySoft,
          primaryTintBorder: THEME_TOKENS.colors.primaryTintBorder,
          accent: THEME_TOKENS.colors.accent,
          accentHover: THEME_TOKENS.colors.accentHover,
          accentActive: THEME_TOKENS.colors.accentActive,
          accentSoft: THEME_TOKENS.colors.accentSoft,
          accentText: THEME_TOKENS.colors.accentText,
          accentTintBorder: THEME_TOKENS.colors.accentTintBorder,
          heading: THEME_TOKENS.colors.inkHeading,
          headingMuted: THEME_TOKENS.colors.inkHeadingMuted,
          body: THEME_TOKENS.colors.inkBody,
          bodyMuted: THEME_TOKENS.colors.inkBodyMuted,
          muted: THEME_TOKENS.colors.inkMuted,
          dim: THEME_TOKENS.colors.inkPlaceholder,
        },
      },
      borderRadius: {
        md: THEME_TOKENS.radii.md,
        lg: THEME_TOKENS.radii.lg,
        xl: THEME_TOKENS.radii.xl,
        '2xl': THEME_TOKENS.radii['2xl'],
      },
      fontFamily: {
        sans: THEME_TOKENS.fonts.sans,
        mono: THEME_TOKENS.fonts.mono,
      },
      boxShadow: {
        'soft-xs': THEME_TOKENS.shadows.xs,
        'soft-card': THEME_TOKENS.shadows.card,
        'soft-elevated': THEME_TOKENS.shadows.elevated,
        'soft-modal': THEME_TOKENS.shadows.modal,
      },
    },
  },
  plugins: [],
};
