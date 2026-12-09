const { colors, spacing, radius, fontSize, touchTarget } = require('./theme/tokens');

const px = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, `${v}px`]));

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './features/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    // Only token values are available, so screens cannot use arbitrary sizes or colours.
    colors: { transparent: 'transparent', ...colors },
    spacing: { 0: '0px', ...px(spacing) },
    borderRadius: { none: '0px', ...px(radius), full: '9999px' },
    fontSize: px(fontSize),
    extend: {
      minHeight: { touch: `${touchTarget}px`, multiline: `${touchTarget * 2.5}px` },
      minWidth: { touch: `${touchTarget}px` },
    },
  },
  plugins: [],
};
