/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#1B4332',
          50: '#EDF6F1',
          100: '#D4EAE0',
          200: '#A9D5C1',
          300: '#74B89A',
          400: '#40916C',
          500: '#2D6A4F',
          600: '#1B4332',
          700: '#143325',
          800: '#0E241A',
          900: '#081510',
        },
        leaf: {
          DEFAULT: '#40916C',
          light: '#52B788',
          pale: '#D8F3DC',
        },
        warmwhite: '#FAF9F6',
        earth: {
          DEFAULT: '#8B5E3C',
          light: '#B08968',
          pale: '#F3ECE4',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
