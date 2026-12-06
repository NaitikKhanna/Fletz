/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Brand: every "orange" class in the app now renders as teal
        orange: {
          50: '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#0d9488',
          600: '#0f766e',
          700: '#115e59',
        },
        // Dark mode: softer charcoal with a slight green tint instead of blue-black
        slate: {
          700: '#2a3837',
          800: '#1e2928',
          900: '#151e1d',
          950: '#0c1211',
        },
      },
    },
  },
  plugins: [],
};
