import type { Config } from 'tailwindcss'

export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        ui: ['-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        'ui-card': '0 1px 2px rgba(23, 33, 43, 0.04), 0 10px 30px rgba(23, 33, 43, 0.035)',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        'ui-sm': 'var(--ui-radius-sm)',
        'ui-md': 'var(--ui-radius-md)',
        'ui-lg': 'var(--ui-radius-lg)',
      },
      colors: {
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: 'hsl(var(--card))',
        'card-foreground': 'hsl(var(--card-foreground))',
        primary: 'hsl(var(--primary))',
        'primary-foreground': 'hsl(var(--primary-foreground))',
        muted: 'hsl(var(--muted))',
        'muted-foreground': 'hsl(var(--muted-foreground))',
        border: 'hsl(var(--border))',
        nav: '#0A2948',
        canvas: '#F4F8FB',
        ink: '#14283D',
        slate: '#60758A',
        'border-subtle': '#DDE4EA',
        'primary-container': '#0055C6',
        'ui-canvas': 'var(--ui-canvas)',
        'ui-surface': 'var(--ui-surface)',
        'ui-ink': 'var(--ui-ink)',
        'ui-muted': 'var(--ui-muted)',
        'ui-border': 'var(--ui-border)',
        'ui-brand': 'var(--ui-brand)',
        'ui-brand-soft': 'var(--ui-brand-soft)',
      },
    },
  },
  plugins: [],
} satisfies Config
