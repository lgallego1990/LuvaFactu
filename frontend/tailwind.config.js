/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg:          '#05080f',
        surface:     '#080d18',
        'surface-2': '#0d1422',
        border:      '#0f1926',
        'border-2':  '#162030',
        gold:        '#d4a853',
        'gold-h':    '#e0b85e',
        primary:     '#d4a853',
        'primary-h': '#e0b85e',
        muted:       '#8a9db8',
        'muted-2':   '#4a6080',
        'muted-3':   '#2e4259',
      },
      fontFamily: {
        outfit:      ['Syne', 'sans-serif'],
        manrope:     ['IBM Plex Sans', 'sans-serif'],
        syne:        ['Syne', 'sans-serif'],
        ibm:         ['IBM Plex Sans', 'sans-serif'],
        'ibm-mono':  ['IBM Plex Mono', 'monospace'],
      },
      backdropBlur: { xs: '2px' },
    },
  },
  plugins: [],
}
