/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          800: '#065f46',
          900: '#064e3b',
        },
        ocean: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          900: '#0c4a6e',
        },
        amber: {
          50: '#fffbeb',
          100: '#fef3c7',
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
        },
        danger: {
          50: '#fef2f2',
          100: '#fee2e2',
          300: '#fca5a5',
          500: '#ef4444',
          600: '#dc2626',
          700: '#b91c1c',
          900: '#7f1d1d',
        },
        success: {
          50: '#f0fdf4',
          100: '#dcfce7',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
        },
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in-right': {
          '0%': { transform: 'translateX(100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        pulse_ring: {
          '0%': { boxShadow: '0 0 0 0 rgba(16,185,129,0.45)' },
          '100%': { boxShadow: '0 0 0 14px rgba(16,185,129,0)' },
        },
        'flash-alert': {
          '0%, 100%': { backgroundColor: '#b91c1c', boxShadow: '0 0 0 0 rgba(220,38,38,0.7)' },
          '50%': { backgroundColor: '#dc2626', boxShadow: '0 0 0 12px rgba(220,38,38,0)' },
        },
        'row-flash': {
          '0%': { boxShadow: '0 0 0 3px rgba(14,165,233,0.7)' },
          '100%': { boxShadow: '0 0 0 0 rgba(14,165,233,0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.25s ease-out both',
        'slide-in-right': 'slide-in-right 0.3s ease-out both',
        pulse_ring: 'pulse_ring 1.6s ease-out infinite',
        'flash-alert': 'flash-alert 0.9s ease-in-out infinite',
        'row-flash': 'row-flash 1.6s ease-out both',
      },
    },
  },
  plugins: [],
};
