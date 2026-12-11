// Design tokens (placeholders until brand colours are confirmed; see AGENTS.md).
// Plain CommonJS so tailwind.config.js can load it; types live in tokens.d.ts.
const colors = {
  primary: '#D0FE1D',
  // Dark text on the lime primary (white would be unreadable).
  'primary-foreground': '#172033',
  background: '#FFFFFF',
  surface: '#F3F6F8',
  border: '#DDE4EA',
  text: '#172033',
  'text-muted': '#6B778C',
  danger: '#DC2626',
  success: '#16A34A',
  info: '#2563EB',
  warning: '#D97706',
};

// 4 pt scale.
const spacing = { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32 };

const radius = { control: 12, card: 16 };

const fontSize = { xs: 12, sm: 14, base: 16, lg: 20, xl: 28 };

/** Diameters of the profile photo (pt). */
const avatarSize = { sm: 40, md: 56, lg: 96 };

/** Minimum touch target (pt). */
const touchTarget = 44;

module.exports = { colors, spacing, radius, fontSize, touchTarget, avatarSize };
