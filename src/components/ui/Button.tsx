import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'icon';
export type ButtonSize = 'sm' | 'md' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  active?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-brand text-white hover:bg-brand-hover border border-transparent shadow-xs disabled:opacity-45 disabled:hover:bg-brand',
  secondary:
    'bg-surface-elevated text-ink border border-line hover:bg-surface-muted hover:border-line-strong disabled:opacity-45 disabled:hover:bg-surface-elevated',
  ghost:
    'bg-transparent text-ink-muted border border-transparent hover:bg-surface-muted hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent',
  icon: 'bg-transparent text-ink-muted border border-transparent hover:bg-surface-muted hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-2.5 text-xs font-medium rounded-lg gap-1.5',
  md: 'h-9 px-3 text-sm font-medium rounded-lg gap-2',
  icon: 'h-8 w-8 rounded-lg',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'secondary',
      size = 'sm',
      active = false,
      type = 'button',
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'fc-focus-ring inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          active &&
            'bg-indigo-500/12 text-indigo-600 border-indigo-500/30 dark:text-indigo-400 dark:bg-indigo-500/18',
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
