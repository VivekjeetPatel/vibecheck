import React from 'react';
import { Loader2 } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'yellow' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#F04B2B] text-white border-2 border-[#171613] hover:bg-[#171613] hover:text-[#F3F0E7] brutal-shadow-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none',
  secondary:
    'bg-[#171613] text-[#F3F0E7] border-2 border-[#171613] hover:bg-[#F04B2B] hover:text-white brutal-shadow-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none',
  yellow:
    'bg-[#F3C744] text-[#171613] border-2 border-[#171613] hover:bg-[#171613] hover:text-[#F3C744] brutal-shadow-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none',
  outline:
    'bg-white text-[#171613] border-2 border-[#171613] hover:bg-[#171613] hover:text-[#F3F0E7]',
  ghost:
    'bg-transparent text-[#171613] border-2 border-transparent hover:border-[#171613] hover:bg-white',
  danger:
    'bg-white text-[#F04B2B] border-2 border-[#F04B2B] hover:bg-[#F04B2B] hover:text-white',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-2 text-xs tracking-wider uppercase font-bold gap-1.5',
  md: 'px-5 py-3 text-xs tracking-wider uppercase font-bold gap-2',
  lg: 'px-7 py-4 text-sm tracking-wider uppercase font-bold gap-2.5',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  children,
  disabled,
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center rounded-none transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-x-0 disabled:hover:translate-y-0 whitespace-nowrap ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : icon}
      <span>{children}</span>
    </button>
  );
}

