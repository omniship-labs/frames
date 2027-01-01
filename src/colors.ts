// The backdrop's colours, in the order the cycle goes through them. To add one, add a line: a name and a hex code.
// Its shade for dark mode is worked out from it. A third entry sets that shade by hand.
// Keep near-alike colours apart, so each change shows.
export const COLORS: [name: string, light: string, dark?: string][] = [
  ['Blue', '#93c6e6', '#2a6fa8'],
  ['Cream', '#fff7bd', '#8a6420'],
  ['Coral', '#ef927b', '#bf4f3a'],
  ['Mint', '#94d6b4'],
  ['Blush', '#ffcace'],
  ['Aqua', '#69d2e7'],
  ['Vanilla', '#f8ecc2', '#7a624a'],
  ['Pink', '#fc9d9a'],
  ['Sage', '#80b08a'],
  ['Sand', '#ead5bd', '#935a36'],
  ['Periwinkle', '#aacbf5'],
  ['Peach', '#feaa8c', '#b0532f'],
  ['Pistachio', '#bcdeb2'],
  ['Ivory', '#fff3cd', '#756639'],
];
