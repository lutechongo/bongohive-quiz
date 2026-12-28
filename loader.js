// The BH Fun loader: the BongoHive emblem builds itself, blade by blade, then the centre ring.
const CSS = `@keyframes bhall{0%,88%{opacity:1}100%{opacity:0}}
@keyframes bhring{0%,74%{opacity:0;transform:scale(.8)}88%,100%{opacity:1;transform:scale(1)}}
@keyframes bhp0{0%,6%{opacity:0;transform:rotate(-12deg) scale(.94)}30%,100%{opacity:1;transform:rotate(0) scale(1)}}
@keyframes bhp1{0%,16%{opacity:0;transform:rotate(-12deg) scale(.94)}40%,100%{opacity:1;transform:rotate(0) scale(1)}}
@keyframes bhp2{0%,26%{opacity:0;transform:rotate(-12deg) scale(.94)}50%,100%{opacity:1;transform:rotate(0) scale(1)}}
@keyframes bhp3{0%,36%{opacity:0;transform:rotate(-12deg) scale(.94)}60%,100%{opacity:1;transform:rotate(0) scale(1)}}
@keyframes bhp4{0%,46%{opacity:0;transform:rotate(-12deg) scale(.94)}70%,100%{opacity:1;transform:rotate(0) scale(1)}}
@keyframes bhp5{0%,56%{opacity:0;transform:rotate(-12deg) scale(.94)}80%,100%{opacity:1;transform:rotate(0) scale(1)}}
.bhm path{transform-box:view-box;transform-origin:55px 59.6px}
.bhm g{animation:bhall 3.4s ease-in-out infinite}
.bhm .b0{opacity:0;animation:bhp0 3.4s cubic-bezier(.45,0,.25,1) infinite}
.bhm .b1{opacity:0;animation:bhp1 3.4s cubic-bezier(.45,0,.25,1) infinite}
.bhm .b2{opacity:0;animation:bhp2 3.4s cubic-bezier(.45,0,.25,1) infinite}
.bhm .b3{opacity:0;animation:bhp3 3.4s cubic-bezier(.45,0,.25,1) infinite}
.bhm .b4{opacity:0;animation:bhp4 3.4s cubic-bezier(.45,0,.25,1) infinite}
.bhm .b5{opacity:0;animation:bhp5 3.4s cubic-bezier(.45,0,.25,1) infinite}
.bhm .ring{opacity:0;animation:bhring 3.4s cubic-bezier(.45,0,.25,1) infinite}
@media (prefers-reduced-motion:reduce){.bhm g,.bhm path{animation:none!important;opacity:1!important}}`;
const PATHS = `<path class="b0" d="M26.75 40.62 27.12 41.00 27.62 41.00 28.62 39.88 33.25 36.00 37.75 32.88 42.50 30.00 50.75 26.00 54.75 24.62 55.62 24.12 57.25 23.75 58.50 23.12 66.12 21.00 76.50 19.12 81.75 18.75 89.62 18.75 91.50 19.00 92.12 18.88 92.38 18.38 64.38 2.00 62.00 1.12 60.00 0.75 59.12 0.00 49.38 0.00 48.50 0.75 45.62 1.50 43.25 3.50 39.12 9.00 35.25 15.38 33.75 18.62 33.12 19.50 32.88 20.50 32.12 21.75 31.88 22.75 31.25 23.75 30.88 25.25 30.25 26.38 28.12 33.12 27.88 34.88 27.12 37.38Z"/><path class="b1" d="M59.62 26.00 59.62 26.38 60.12 26.75 61.88 27.12 68.38 30.12 75.00 34.12 81.88 39.12 88.50 44.88 94.00 50.38 99.75 57.25 104.88 64.88 106.75 68.25 108.25 71.62 108.62 71.75 109.00 71.38 108.88 37.88 107.75 33.88 105.62 29.50 103.75 26.88 101.25 24.12 99.88 23.12 95.88 22.12 89.38 21.50 82.62 21.50 75.25 22.12 69.38 23.12 60.88 25.25Z"/><path class="b2" d="M86.50 46.88 86.00 47.38 86.50 50.38 86.88 54.38 86.75 63.38 85.88 72.75 83.88 83.62 81.88 90.75 78.88 98.62 75.75 105.12 72.75 110.25 72.00 111.00 71.25 112.38 71.38 112.62 72.62 112.25 83.00 106.00 87.38 103.62 88.12 103.00 88.88 102.75 89.62 102.12 97.00 97.88 99.75 95.88 102.88 92.88 105.75 89.00 107.75 84.88 108.62 82.12 108.62 80.25 107.75 77.00 107.12 75.88 106.75 74.50 105.00 71.25 104.62 70.12 101.75 65.12 98.75 60.62 95.62 56.50 91.12 51.38Z"/><path class="b3" d="M81.88 79.75 81.62 79.38 81.25 79.38 76.12 83.75 68.38 88.75 60.25 92.88 52.25 95.88 45.00 97.88 34.62 99.75 27.50 100.25 21.75 100.25 16.88 99.88 16.38 100.38 16.88 100.88 20.88 103.00 26.88 106.75 27.62 107.00 44.00 116.75 46.75 117.75 48.75 118.12 49.62 118.88 59.38 118.88 60.25 118.12 62.25 117.75 64.38 116.75 66.75 114.12 71.62 106.75 74.75 101.00 77.75 94.12 78.12 92.50 78.62 91.62 79.00 90.00 79.75 88.25 80.00 86.62 80.62 85.12Z"/><path class="b4" d="M0.00 46.25 0.00 81.88 0.50 82.12 0.88 82.88 1.00 83.88 1.88 85.75 2.00 86.50 4.25 90.50 6.12 92.88 8.25 95.00 9.62 95.75 14.88 96.88 21.38 97.50 27.25 97.50 36.50 96.62 38.38 96.12 42.12 95.62 49.62 93.62 49.50 93.00 42.38 89.75 34.12 84.75 28.75 80.75 21.38 74.12 16.88 69.50 10.12 61.50 5.12 54.50 2.12 49.50 0.75 46.75Z"/><path class="b5" d="M36.50 6.75 35.75 7.00 33.00 8.88 9.75 22.25 8.62 23.12 6.00 25.75 4.00 28.38 2.12 31.62 1.75 33.00 1.12 34.12 0.88 35.50 0.50 36.25 0.00 36.50 0.00 38.25 0.75 39.12 1.00 40.62 2.00 43.12 4.12 47.38 7.12 52.38 11.12 58.12 16.12 64.38 21.12 69.88 23.50 72.25 24.00 72.50 24.50 72.50 24.50 71.75 24.00 70.25 23.12 63.50 22.88 51.38 23.12 46.38 24.12 38.25 26.12 29.88 26.62 28.88 28.00 24.38 28.75 23.00 29.00 21.88 29.75 20.62 30.00 19.62 32.25 15.12 36.00 8.75 36.88 7.88 37.00 7.38Z"/><path class="ring" d="M52.88 30.50 48.00 31.25 43.00 33.00 40.75 34.12 37.75 36.12 33.25 40.25 30.25 44.25 28.25 48.00 27.88 49.38 27.25 50.50 26.00 55.88 25.88 62.25 26.25 65.25 27.12 68.62 29.12 73.38 32.38 78.25 36.75 82.62 41.25 85.62 46.00 87.75 49.62 88.75 51.62 89.00 58.25 89.00 60.75 88.62 63.50 87.88 68.88 85.50 71.62 83.75 74.50 81.38 77.88 77.62 80.75 73.12 82.75 68.12 83.62 64.38 83.88 62.12 83.75 55.88 82.62 50.88 82.12 50.00 81.75 48.50 79.75 44.62 76.62 40.38 72.25 36.25 67.12 33.12 62.00 31.25 57.12 30.50ZM52.38 40.75 55.25 40.62 59.00 41.00 62.25 42.00 65.88 44.00 69.62 47.38 71.88 50.50 72.88 52.50 74.00 56.25 74.25 61.38 73.88 64.38 73.00 67.12 70.88 71.00 69.12 73.12 66.00 75.88 62.75 77.75 58.88 79.00 56.75 79.25 52.88 79.25 50.88 79.00 47.25 77.88 45.25 76.88 42.25 74.75 39.00 71.25 37.12 68.12 35.88 64.38 35.50 61.88 35.50 58.12 35.88 55.50 37.00 52.12 39.00 48.75 42.38 45.12 45.25 43.12 47.50 42.00 50.12 41.12Z"/>`;
let added = false;
const addCss = () => { if (added || document.getElementById('bhLoaderCss')) return; added = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** The emblem on its own. color defaults to the text colour. */
export function emblem(size = 84, color = 'currentColor') {
  addCss();
  return `<svg class="bhm" width="${size}" height="${Math.round(size * 119 / 110)}" viewBox="0 0 110 119" role="img" aria-label="Loading" fill="${color}" fill-rule="evenodd"><g>${PATHS}</g></svg>`;
}
/** A full loading screen: emblem, "BH Fun", and what is happening. */
export function loader(text = 'Loading', sub = '', size = 84) {
  return `<div class="bh-load" role="status">${emblem(size)}<div style="display:flex;flex-direction:column;align-items:center;gap:12px"><div class="wm">BH <span>Fun</span></div>
    <div class="st2"><span id="bootMsg">${esc(text)}</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></div>${sub ? `<div class="st2" style="font-size:15px;opacity:.8">${esc(sub)}</div>` : ''}</div></div>`;
}
