import { connect } from './core.js';
import { loader } from './loader.js';
import { applyHost } from './theme.js';

const root = document.getElementById('root');
const isHost = () => location.hash.startsWith('#host');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const status = msg => { const el = root.querySelector('#bootMsg'); if (el) el.textContent = msg; };

export function showError(err, what = "Couldn't connect to the game.") {
  document.body.classList.remove('lt');
  const code = err?.code || err?.message || String(err || '');
  root.innerHTML = `<div class="boot"><img src="logo-white.png" alt="BongoHive" class="logo"><p style="font-size:18px;color:var(--ink)">${esc(what)}</p>
    <p>Check your internet connection. On office Wi-Fi? Try mobile data, or the other way round.</p>
    <button class="gold" type="button" id="retry">Try again</button>
    <p style="font-size:12px;color:var(--mute)">Error: ${esc(code)}</p></div>`;
  root.querySelector('#retry').onclick = () => location.reload();
}

(async () => {
  const host = isHost();
  if (host) { document.body.classList.add('lt'); applyHost(); }
  root.innerHTML = loader('Loading');
  let api;
  try { api = await connect(status, { anon: !host }); }
  catch (e) { console.error(e); showError(e); return; }
  const mod = await import(host ? './shell.js' : './join.js');
  mod.start(api, root, { showError });
  // Moving between the player page and the host pages needs a fresh start; the host pages handle their own links.
  window.addEventListener('hashchange', () => { if (isHost() !== host) location.reload(); });
})();
