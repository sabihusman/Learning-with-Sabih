// The font for words drawn inside the 3D figures, served with the site. Without it the text library
// fetches one from an outside server, and the whole figure waits for the answer (#418).
// Noto Sans, Latin letters only; licence in app/fonts/OFL.txt.
export const LABEL_FONT = new URL('../fonts/noto-sans-latin.ttf', import.meta.url).href
