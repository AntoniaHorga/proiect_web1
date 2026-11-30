// DESIGN.md guardrail: text contrast ≥ 4.5:1. The treemap and the panel header put a label on a
// domain colour; this picks the text colour (two tokens) that contrasts more with the fill.

/** WCAG 2.1 relative luminance of a #RRGGBB or #RGB colour (the browser returns --color-white as "#fff"). */
function luminance(color: string): number {
  const hex = color.length === 4 ? `#${[...color.slice(1)].map((c) => c + c).join('')}` : color;
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

/** `light` (white) where it contrasts at least as well as `dark`, otherwise `dark`. */
export function readableTextColor(fill: string, light: string, dark: string): string {
  return contrastRatio(fill, light) >= contrastRatio(fill, dark) ? light : dark;
}
