/** @type {import('tailwindcss').Config} */

// Every colour is a role, defined once for light and once for dark in src/index.css.
const role = name => `rgb(var(--${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  future: { hoverOnlyWhenSupported: true },
  theme: {
    colors: {
      transparent: 'transparent', current: 'currentColor', white: '#fff', black: '#000',
      page: role('page'), side: role('side'), well: role('well'), raised: role('raised'), field: role('field'),
      line: role('line'), edge: role('edge'), ink: role('ink'), soft: role('soft'), link: role('link'),
      accent: { DEFAULT: role('accent'), deep: role('accent-deep'), ink: role('accent-ink'), soft: role('accent-soft') },
      band: { DEFAULT: role('band'), well: role('band-well'), ink: role('band-ink'), soft: role('band-soft'), edge: role('band-edge') },
      rule: role('rule'), 'money-in': role('money-in'), 'money-out': role('money-out'),
      good: { DEFAULT: role('good'), soft: role('good-soft') },
      warn: { DEFAULT: role('warn'), soft: role('warn-soft') },
      bad: { DEFAULT: role('bad'), soft: role('bad-soft'), fill: role('bad-fill') }
    },
    fontFamily: {
      sans: ['Archivo', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Noto Sans Sinhala', 'Sinhala Sangam MN', 'Noto Sans Tamil', 'Tamil Sangam MN', 'Nirmala UI', 'sans-serif']
    },
    fontSize: {
      xs: ['12px', '16px'], sm: ['13px', '18px'], base: ['14px', '20px'], md: ['16px', '24px'],
      lg: ['18px', '24px'], xl: ['22px', '28px'], '2xl': ['26px', '32px'], '3xl': ['32px', '38px']
    },
    borderRadius: { none: '0', sm: '4px', DEFAULT: '6px', md: '6px', lg: '8px', xl: '12px', full: '9999px' },
    boxShadow: {
      none: 'none',
      pop: '0 0 0 1px rgb(var(--ring) / .1), 0 2px 4px rgb(var(--shade) / .06), 0 12px 32px -4px rgb(var(--shade) / .18)',
      dialog: '0 0 0 1px rgb(var(--ring) / .08), 0 24px 64px -8px rgb(var(--shade) / .32)'
    },
    transitionTimingFunction: {
      DEFAULT: 'cubic-bezier(.23,1,.32,1)', out: 'cubic-bezier(.23,1,.32,1)', 'in-out': 'cubic-bezier(.77,0,.175,1)',
      exit: 'cubic-bezier(.4,0,.6,1)', drawer: 'cubic-bezier(.32,.72,0,1)', linear: 'linear'
    },
    zIndex: { 0: '0', 10: '10', band: '30', bar: '31', dialog: '50', menu: '60', toast: '70' },
    extend: {
      maxWidth: { page: '1180px', read: '68ch' },
      spacing: { band: '54px' }
    }
  },
  plugins: []
}
