import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        stadium: {
          navy: '#060B19',
          surface: '#0C1428',
          gold: '#F59E0B',
        },
      },
      fontFamily: {
        display: ['var(--font-rajdhani)', 'var(--font-oswald)', 'sans-serif'],
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        pulseGlow: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
      },
      animation: {
        marquee: 'marquee 45s linear infinite',
        'pulse-glow': 'pulseGlow 1.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
