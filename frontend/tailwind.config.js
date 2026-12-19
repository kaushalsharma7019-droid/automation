/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F8FAFC',
        surface: '#FFFFFF',
        primary: {
          DEFAULT: '#6257E8',
          hover: '#5045D4',
          soft: '#EEF0FF',
        },
        secondary: {
          DEFAULT: '#16B8A6',
          soft: '#E6F9F6',
        },
        ink: {
          DEFAULT: '#172033',
          secondary: '#687386',
          muted: '#929BAD',
        },
        line: '#E7EAF0',
        success: {
          DEFAULT: '#16A36A',
          soft: '#E9F8F1',
        },
        warning: {
          DEFAULT: '#E9A23B',
          soft: '#FEF5E6',
        },
        error: {
          DEFAULT: '#DC5555',
          soft: '#FCECEC',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Manrope', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        card: '14px',
        control: '10px',
      },
      boxShadow: {
        subtle: '0 1px 2px rgba(23, 32, 51, 0.04), 0 1px 3px rgba(23, 32, 51, 0.03)',
        card: '0 4px 16px rgba(23, 32, 51, 0.05)',
        popover: '0 12px 32px rgba(23, 32, 51, 0.12)',
      },
    },
  },
  plugins: [],
};
