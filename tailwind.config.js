/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#0a1628',
          900: '#0f1e3a',
          800: '#16294f',
          700: '#1e3a5f',
          600: '#2a4d7f',
          500: '#3a6299',
          400: '#5577b3',
          300: '#7a9bcc',
          200: '#a8c0db',
          100: '#d0dcef',
          50: '#eef3f9',
        },
        gold: {
          600: '#b8924a',
          500: '#c8a45c',
          400: '#d4b66e',
          300: '#e0c885',
          200: '#ebd9a8',
          100: '#f5ebcf',
          50: '#faf5e6',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        arabic: ['Cairo', 'Tajawal', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
