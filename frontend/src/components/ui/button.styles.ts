import { cva, type VariantProps } from 'class-variance-authority'

export const buttonStyles = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-brand focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'rounded-md bg-primary text-primary-foreground hover:opacity-90',
        brand: 'rounded-ui-sm bg-ui-brand text-white hover:bg-[#1c478c]',
        secondary: 'rounded-ui-sm border border-ui-border bg-ui-surface text-ui-ink hover:bg-ui-canvas',
        ghost: 'rounded-ui-sm text-ui-muted hover:bg-ui-canvas hover:text-ui-ink',
      },
      size: {
        default: 'h-9 px-4 text-sm',
        sm: 'h-8 px-3 text-xs',
        md: 'h-10 px-4 text-sm',
      },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
)

export type ButtonStyleProps = VariantProps<typeof buttonStyles>
