/** Palette « nuit de concert », partagée par le canvas et le CSS. */
export const PALETTE = {
  ink: '#141032',
  aubergine: '#2a1240',
  night: '#3b1f6b',
  magenta: '#ff3d8b',
  turquoise: '#2af5d2',
  gold: '#ffc94a',
  white: '#fff7ec',
  danger: '#ff4b4b',
} as const;

export const FONT_DISPLAY = '"Anton", "Impact", sans-serif';
export const FONT_UI = '"Barlow Condensed", "Arial Narrow", sans-serif';

/** Polices du canvas, construites une fois (pas de chaîne recréée à chaque image). */
export const FONTS = {
  D_22: `22px ${FONT_DISPLAY}`,
  D_28: `28px ${FONT_DISPLAY}`,
  U_600_16: `600 16px ${FONT_UI}`,
  U_600_20: `600 20px ${FONT_UI}`,
  U_700_14: `700 14px ${FONT_UI}`,
  U_700_15: `700 15px ${FONT_UI}`,
  U_700_18: `700 18px ${FONT_UI}`,
  U_700_20: `700 20px ${FONT_UI}`,
  U_700_22: `700 22px ${FONT_UI}`,
  D_italic_110: `italic 110px ${FONT_DISPLAY}`,
  D_italic_24: `italic 24px ${FONT_DISPLAY}`,
  D_italic_46: `italic 46px ${FONT_DISPLAY}`,
  D_italic_54: `italic 54px ${FONT_DISPLAY}`,
  D_italic_72: `italic 72px ${FONT_DISPLAY}`,
} as const;
