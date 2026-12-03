import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const variants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-btn text-sm font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none select-none',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-white hover:bg-[#5a2368] dark:bg-[#7b3c8e] dark:hover:bg-[#8e49a2]',
        secondary: 'bg-surface2 text-ink hover:bg-line/60 border border-line',
        outline: 'border border-line bg-surface hover:bg-surface2 text-ink',
        ghost: 'hover:bg-surface2 text-ink',
        danger: 'bg-danger text-white hover:bg-red-800',
        accent: 'bg-accent text-white hover:bg-[#9c5b52]',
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
