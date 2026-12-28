// Light and dark. Host pages: Light, Dark or Match my device, remembered on this computer.
// Game screens: the big screen's switch is saved on the game, and phones follow it.
const get = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const mq = window.matchMedia?.('(prefers-color-scheme: dark)');

export const hostPref = () => get('bh-host-theme', 'light');
export function applyHost() {
  const p = hostPref(), dark = p === 'dark' || (p === 'system' && !!mq?.matches);
  document.body.classList.toggle('dk', dark);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#121110' : '#F6F1E8');
  return dark;
}
export function setHost(p) { put('bh-host-theme', p); return applyHost(); }
mq?.addEventListener?.('change', () => { if (hostPref() === 'system' && document.body.classList.contains('lt')) applyHost(); });

export const screenPref = () => get('bh-screen-theme', 'dark');
export const setScreenPref = t => put('bh-screen-theme', t);
/** Game screens: light or dark, on the body (live) or on a preview frame. */
export function applyGame(theme, el = document.body) {
  el.classList.toggle('gl', theme === 'light');
  if (el === document.body) document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'light' ? '#F6F1E8' : '#0E0E0E');
}
export const SUN = 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8';
export const MOON = 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z';
export const svg = (d, s = 18, c = 'currentColor', w = 2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
/** The sun/moon button for the big screen. */
export const themeBtn = theme => `<button type="button" class="sm thm" id="thmBtn" title="Switch to ${theme === 'light' ? 'dark' : 'light'} mode" aria-label="Switch to ${theme === 'light' ? 'dark' : 'light'} mode">${svg(theme === 'light' ? MOON : SUN, 18)}</button>`;
