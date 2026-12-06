import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const variants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-btn text-sm font-semibold transition-colors duration-fast disabled:opacity-50 disabled:pointer-events-none select-none',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-white hover:bg-primary-hover dark:bg-primary-hover dark:hover:bg-primary-hover/90',
        secondary: 'bg-cream text-primary hover:bg-cream/80 dark:bg-primary-soft dark:text-brand',
        outline: 'border border-primary bg-transparent text-primary hover:bg-primary-soft dark:border-brand dark:text-brand',
        ghost: 'hover:bg-surface2 text-ink',
        danger: 'bg-danger text-white hover:bg-danger/90 dark:text-dark',
        accent: 'bg-accent text-ink hover:bg-accent/85',
      },
      size: { sm: 'h-8 px-3 text-[13px]', md: 'h-9 px-4', lg: 'h-10 px-5', icon: 'h-9 w-9' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof variants> {}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, type = 'button', ...p }, ref) => (
  <button ref={ref} type={type} className={cn(variants({ variant, size }), className)} {...p} />
));
Button.displayName = 'Button';
