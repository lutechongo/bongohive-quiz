import { connect } from './core.js';

const root = document.getElementById('root');
const isHost = () => location.hash === '#host';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const status = msg => { const el = root.querySelector('#bootMsg'); if (el) el.textContent = msg; };

export function showError(err, what = "Couldn't connect to the quiz.") {
  const code = err?.code || err?.message || String(err || '');
  root.innerHTML = `<div class="boot"><img src="logo-white.png" alt="BongoHive" class="logo"><p style="font-size:18px;color:var(--ink)">${esc(what)}</p>
    <p>Check your internet connection. On office Wi-Fi? Try mobile data, or the other way round.</p>
    <button class="gold" type="button" id="retry">Try again</button>
    <p style="font-size:12px;color:var(--mute)">Error: ${esc(code)}</p></div>`;
  root.querySelector('#retry').onclick = () => location.reload();
}

(async () => {
  root.innerHTML = '<div class="boot"><img src="logo-white.png" alt="BongoHive" class="logo"><p id="bootMsg">Loading the quiz…</p></div>';
  let api;
  try { api = await connect(status); }
  catch (e) { console.error(e); showError(e); return; }
  status('Connecting to the game…');
  const mod = await import(isHost() ? './host.js' : './player.js');
  mod.start(api, root, { showError });
  window.addEventListener('hashchange', () => location.reload());
})();
