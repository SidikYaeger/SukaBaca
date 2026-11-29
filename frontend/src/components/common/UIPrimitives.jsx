import React from 'react';
import { Loader2 } from 'lucide-react';

/**
 * Editorial Button Primitive
 * Variants: primary | secondary | ghost | outline | pro | danger
 * Sizes: sm | md | lg
 */
export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  loading = false,
  onClick,
  type = 'button',
  icon: Icon,
  ...props
}) {
  const baseStyles =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-lg select-none transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35 focus-visible:ring-offset-1 cursor-pointer';

  const sizeStyles = {
    sm: 'text-xs px-3 py-1.5',
    md: 'text-xs sm:text-sm px-4 py-2',
    lg: 'text-sm sm:text-base px-5 py-2.5',
  };

  const variantStyles = {
    primary:
      'bg-academic-primary hover:bg-academic-primaryHover active:bg-academic-primaryActive text-white border border-transparent shadow-soft-xs',
    secondary:
      'bg-academic-elevated hover:bg-academic-canvas active:bg-academic-subtle text-academic-heading border border-academic-border hover:border-academic-borderStrong shadow-soft-xs',
    ghost:
      'bg-transparent hover:bg-academic-subtle text-academic-body hover:text-academic-heading border border-transparent',
    outline:
      'bg-academic-elevated hover:bg-academic-canvas text-academic-heading border border-academic-borderStrong hover:border-academic-dim shadow-soft-xs',
    pro:
      'bg-academic-accent hover:bg-academic-accentHover active:bg-academic-accentActive text-white border border-transparent shadow-soft-xs',
    danger:
      'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 hover:border-red-300',
  };

  const iconSize = size === 'sm' ? 14 : 16;

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`${baseStyles} ${sizeStyles[size] || sizeStyles.md} ${variantStyles[variant] || variantStyles.primary} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 size={iconSize} className="animate-spin shrink-0" aria-hidden="true" />
      ) : Icon ? (
        <Icon size={iconSize} className="shrink-0" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}

/**
 * Editorial Card Container
 * Variants: default | interactive | elevated | tinted
 */
export function Card({
  children,
  variant = 'default',
  className = '',
  hoverEffect = false,
  ...props
}) {
  const resolvedVariant = hoverEffect && variant === 'default' ? 'interactive' : variant;

  const variantStyles = {
    default: 'bg-academic-elevated border border-academic-border rounded-xl shadow-soft-xs',
    interactive:
      'bg-academic-elevated border border-academic-border rounded-xl shadow-soft-xs hover:border-academic-borderStrong hover:shadow-soft-card transition-[border-color,box-shadow] duration-150',
    elevated: 'bg-academic-elevated border border-academic-border rounded-xl shadow-soft-card',
    tinted: 'bg-academic-subtle border border-academic-border rounded-xl',
  };

  return (
    <div
      className={`${variantStyles[resolvedVariant] || variantStyles.default} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Editorial Badge
 * Variants: neutral | brand | pro | success | warning | mono
 */
export function Badge({
  children,
  variant = 'neutral',
  className = '',
}) {
  const variants = {
    neutral: 'text-academic-bodyMuted bg-academic-subtle border-academic-border',
    default: 'text-academic-bodyMuted bg-academic-subtle border-academic-border',
    brand: 'text-academic-primaryHover bg-academic-primarySoft border-academic-primaryTintBorder',
    primary: 'text-academic-primaryHover bg-academic-primarySoft border-academic-primaryTintBorder',
    pro: 'text-academic-accentText bg-academic-accentSoft border-academic-accentTintBorder',
    accent: 'text-academic-accentText bg-academic-accentSoft border-academic-accentTintBorder',
    success: 'text-emerald-800 bg-emerald-50 border-emerald-200',
    warning: 'text-amber-800 bg-amber-50 border-amber-200',
    mono: 'font-mono text-academic-heading bg-academic-elevated border-academic-border',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-tight border rounded-md px-2 py-0.5 ${variants[variant] || variants.neutral} ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * Editorial Input
 * Variants: default | bare
 * Sizes: sm | md
 */
export function Input({
  icon: Icon,
  error = false,
  variant = 'default',
  size = 'md',
  className = '',
  containerClassName = '',
  ...props
}) {
  const sizeClass = size === 'sm' ? 'py-1.5 px-2 text-xs' : 'py-2 px-3 text-sm';

  const variantClass =
    variant === 'bare'
      ? 'border-0 bg-transparent py-1.5 px-1 text-sm focus-visible:outline-none focus-visible:ring-0'
      : `border rounded-lg bg-academic-elevated transition-[border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 ${sizeClass} ${
          error
            ? 'border-red-400 focus-visible:border-red-500 focus-visible:ring-red-500/20'
            : 'border-academic-borderStrong focus-visible:border-academic-primary focus-visible:ring-academic-primary/25'
        }`;

  const inputEl = (
    <input
      className={`w-full text-academic-heading placeholder:text-academic-dim ${variantClass} ${
        Icon ? 'pl-10' : ''
      } ${className}`}
      {...props}
    />
  );

  if (!Icon) return inputEl;

  return (
    <div className={`relative ${containerClassName}`}>
      <Icon
        size={16}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-academic-dim pointer-events-none"
        aria-hidden="true"
      />
      {inputEl}
    </div>
  );
}

/**
 * Editorial Textarea
 */
export function Textarea({
  error = false,
  className = '',
  ...props
}) {
  const borderClass = error
    ? 'border-red-400 focus-visible:border-red-500 focus-visible:ring-red-500/20'
    : 'border-academic-borderStrong focus-visible:border-academic-primary focus-visible:ring-academic-primary/25';

  return (
    <textarea
      className={`w-full py-2.5 px-3 text-sm bg-academic-elevated text-academic-heading placeholder:text-academic-dim border rounded-lg transition-[border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 ${borderClass} ${className}`}
      {...props}
    />
  );
}

/**
 * Editorial Select
 * Variants: default | bare
 * Sizes: sm | md
 */
export function Select({
  variant = 'default',
  size = 'md',
  className = '',
  children,
  ...props
}) {
  const sizeClass = size === 'sm' ? 'py-1.5 px-2.5 text-xs' : 'py-2 px-3 text-xs sm:text-sm';

  const variantClass =
    variant === 'bare'
      ? 'border-0 bg-transparent p-0 py-0.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-0'
      : `border border-academic-borderStrong rounded-lg bg-academic-elevated font-medium transition-[border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/25 focus-visible:border-academic-primary ${sizeClass}`;

  return (
    <select
      className={`w-full text-academic-heading cursor-pointer ${variantClass} ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

/**
 * Smooth Shimmer Skeleton Loader
 */
export function Skeleton({ className = '' }) {
  return <div className={`skeleton-shimmer rounded-lg ${className}`} aria-hidden="true" />;
}
