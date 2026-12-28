// Players: enter a room code (or arrive with ?code=1234 from the QR), then play in that room.
import { esc } from './core.js';
import { loader } from './loader.js';

const ROOM_HOURS = 12;

export function start(api, root, ui = {}) {
  const params = new URLSearchParams(location.search);
  let code = (params.get('code') || '').replace(/\D/g, '').slice(0, 4);
  const $ = s => root.querySelector(s);

  const form = (msg = '') => {
    root.innerHTML = `<div class="phone"><div style="flex:1;display:flex;flex-direction:column;gap:14px;padding-top:6vh">
      <img src="logo-white.png" alt="BongoHive" class="logo">
      <h1 class="p-h" style="margin-top:4vh">Join the game</h1>
      <p class="muted" style="margin:0">Enter the code on the big screen. No account needed.</p>
      <form id="codeF" style="display:flex;flex-direction:column;gap:12px;margin-top:10px">
        <label for="code" style="font-weight:500">Room code</label>
        <input id="code" class="codein" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" value="${esc(code)}" required aria-describedby="cerr">
        <p class="err" id="cerr" role="alert">${esc(msg)}</p>
        <button type="submit" class="gold" style="height:60px;font-size:20px">Join</button>
      </form></div></div>`;
    const inp = $('#code');
    inp.oninput = () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 4); };
    inp.focus();
    $('#codeF').onsubmit = e => { e.preventDefault(); code = inp.value; check(); };
  };

  async function check() {
    if (!/^\d{4}$/.test(code)) return form(code ? 'Room codes have 4 digits.' : '');
    root.innerHTML = loader('Joining room ' + code);
    let meta = null;
    try { meta = await api.get(`rooms/${code}/meta`); }
    catch (e) { return ui.showError?.(e, "Couldn't reach the game."); }
    if (!meta || !meta.createdAt || api.now() - meta.createdAt > ROOM_HOURS * 3600e3) return form(`There's no game with code ${code} right now. Check the big screen and try again.`);
    const u = new URL(location.href); u.searchParams.set('code', code); history.replaceState(null, '', u);
    const mod = await import(meta.kind === 'rounds' ? './rplayer.js' : './player.js');
    mod.start(api.scope(`rooms/${code}`), root, ui);
  }

  if (code) check(); else form();
}
