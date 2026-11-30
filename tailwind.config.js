/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#198754',
          dark: '#14532D',
          light: '#E8F5E9',
          hover: '#157347'
        },
        surface: '#F8FAFC'
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans Kannada', 'system-ui', '-apple-system', 'sans-serif']
      }
    },
  },
  plugins: [],
};
