/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,html}'],
  theme: {
    extend: {
      colors: {
        jamiaNavy: '#0B2545',
        jamiaRoyal: '#133C6D',
        jamiaDeep: '#081B33',
        jamiaGold: '#C8963E',
        jamiaGoldLight: '#E8C57B',
        jamiaSandstone: '#F7F3EB',
        jamiaWarmStone: '#EDE6D6',
        jamiaTerracotta: '#9C5A34',
        slateInk: '#101828'
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans Malayalam', 'system-ui', 'sans-serif'],
        serif: ['Playfair Display', 'Noto Sans Malayalam', 'Georgia', 'serif'],
        arabic: ['Amiri', 'Georgia', 'serif']
      }
    }
  },
  plugins: []
};
