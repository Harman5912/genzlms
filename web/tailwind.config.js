/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        brand: {
          primary: 'var(--brand-primary, #1CB5FF)',
          accent: 'var(--brand-accent, #7B42F6)',
          magenta: '#D938E8',
          violetText: '#A98BFF',
          night: '#000000',
          surface: '#05050B',
        },
        gz: {
          primary: 'var(--gz-primary, #1CB5FF)',
          secondary: 'var(--gz-secondary, #7B42F6)',
          accent: 'var(--gz-accent, #D938E8)',
          bg: 'var(--gz-bg, #000000)',
          surface: 'var(--gz-surface, #05050B)',
          text: 'var(--gz-text, #F8F7FB)',
          violetText: '#A98BFF',
        },
      },
    },
  },
  plugins: [],
};
