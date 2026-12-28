import { esc, TS, LETTERS, POINTS, DEFAULT_TITLE, standings, placeLabel, hex, plural } from './core.js';
import { applyGame } from './theme.js';
import { confetti } from './fx.js';

const CHECK = c => `<svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5 9.5 18 20 6"/></svg>`;
const CROSS = '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#F5F2EA" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const BOLT = c => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>`;

export function start(api, root, ui = {}) {
  const uid = api.uid;
  let players = null, game = null, scores = {}, myAns = null, ansKey = null, unAns = null, pending = null, flash = '', sig = '', timeUp = false, online = true, confettiFor = '';
  const $ = s => root.querySelector(s);
  const me = () => players?.[uid] || null;
  let saved = ''; try { saved = localStorage.getItem('bh-quiz-name') || ''; } catch {}

  let failed = false;
  const fail = (e, what) => { if (failed) return; failed = true; ui.showError?.(e, what); };
  api.onError?.(e => fail(e, "Couldn't load the quiz data."));
  const slow = setTimeout(() => { if (players === null) fail({ code: 'timeout/database' }, 'The quiz is taking too long to connect.'); }, 15000);
  api.on('players', v => { if (failed) return; clearTimeout(slow); players = v || {}; render(); });
  api.on('game', v => { applyGame(v?.theme === 'light' ? 'light' : 'dark', ui.themeEl || document.body); game = v; watchAnswer(); timeUp = false; render(); });
  api.on('scores', v => { scores = v || {}; render(); });
  api.onConnection(ok => { online = ok; const b = $('#offline'); if (b) b.hidden = ok; });
  setInterval(tick, 200);

  function watchAnswer() {
    const key = (game?.phase === 'question' || game?.phase === 'reveal') ? game.key : null;
    if (key === ansKey) return;
    unAns?.(); unAns = null; ansKey = key; myAns = null; pending = null;
    if (key != null) unAns = api.on(`answers/${key}/${uid}`, v => { myAns = v; if (v) pending = null; render(); });
  }
  const openAt = () => (game.startedAt || api.now()) + (game.leadMs || 0);
  const endAt = () => (game.startedAt || api.now()) + (game.durationMs || 30000);
  const inLead = () => game?.phase === 'question' && api.now() < openAt();
  const inTb = () => game?.kind !== 'tb' || !!game.tb?.[uid];
  const mine = () => standings(scores).find(p => p.uid === uid);
  const right = () => !!myAns && Array.isArray(game?.reveal?.answers) && game.reveal.answers.includes(myAns.choice);

  const title = () => String(game?.title || '').trim() || DEFAULT_TITLE;
  function render() {
    if (players === null || failed) return;
    document.title = title();
    const phase = !me() ? 'join' : (game?.phase || 'lobby');
    const s = [phase, title(), game?.description, game?.key, game?.startedAt, inLead(), JSON.stringify(myAns), pending, flash, timeUp, phase === 'lobby' ? Object.keys(players).length + me()?.name : '',
      ['reveal', 'final', 'tie', 'done'].includes(phase) ? JSON.stringify(scores[uid]) + JSON.stringify(game.reveal) + JSON.stringify(game.tie) + (phase === 'final' ? JSON.stringify(scores) : '') : ''].join('|');
    if (s === sig) return; sig = s;
    const p = mine(), win = (phase === 'reveal' && inTb() && right()) || (phase === 'final' && p?.pos === 1);
    root.innerHTML = `${api.demo ? '<div class="banner">Demo mode — works only in tabs on this computer.</div>' : ''}<div class="offline" id="offline" ${online ? 'hidden' : ''}>Reconnecting…</div><div class="phone ${win ? 'win' : ''}">${(screens[phase] || screens.lobby)()}</div>`;
    bind(phase); tick();
    if (phase === 'final' && p?.pos === 1 && confettiFor !== String(game.startedAt)) { confettiFor = String(game.startedAt); confetti({ count: 180 }); }
  }

  const qhead = () => `<div class="p-top"><span style="font-family:Ubuntu,sans-serif;font-size:17px;font-weight:500">${game.kind === 'tb' ? '<span class="gold-t">Tiebreaker</span>' : `Question ${game.index + 1} <span class="muted">of ${game.total}</span>`}</span>`;
  const answerText = () => { const r = game.reveal || {}, o = game.current?.options || [], a = r.answers || []; return a.map(j => `${LETTERS[j]} · ${esc(o[j] || '')}`).join(', '); };
  const foot = () => { const m = scores[uid]; return `<div class="p-foot"><span>${esc(me().name)}</span><span><b>${m ? +m.score || 0 : 0}</b> pts</span></div>`; };
  const logo = (h = 30) => `<img src="logo-white.png" alt="BongoHive" class="logo" style="height:${h}px">`;
  const screens = {
    join: () => `${logo()}<div style="margin-top:8vh;display:flex;flex-direction:column;gap:12px"><h1 class="p-h" style="${title().length > 18 ? 'font-size:34px' : ''}">Welcome to<br><span class="gold-t">${esc(title())}</span></h1>
      <p style="margin:0;font-size:17px;color:var(--soft)">${esc(String(game?.description || '').trim() || 'Fastest right answers win.')}</p></div>
      <form id="joinF" style="display:flex;flex-direction:column;gap:12px"><label for="pname" style="font-weight:500">Your name</label>
      <input id="pname" maxlength="24" autocomplete="given-name" value="${esc(saved)}" style="height:56px;font-size:20px" required>
      <span class="muted" style="font-size:13px">This is what shows on the big screen</span>
      <button class="gold" type="submit" style="height:60px;font-size:20px;margin-top:8px">Join the quiz</button><p class="err" id="jerr" role="alert">${esc(flash)}</p></form>
      <div class="p-note" style="margin-top:auto"><img src="mark-white.png" alt="" style="height:26px">No sign-in needed. Keep this page open — questions appear here.</div>`,
    lobby: () => `${logo()}<div class="center"><div class="bighex g">${CHECK('#111')}</div><h1 class="p-h" style="font-size:36px">You're in, <span class="gold-t">${esc(me().name)}</span></h1>
      <p style="margin:0;color:var(--soft)">Watch the big screen. The first question will appear here when the host starts.</p>
      <p class="muted" style="margin:0">${plural(Object.keys(players).length, 'player')} joined</p></div>
      <button type="button" id="rename" class="sm" style="align-self:center">Not ${esc(me().name)}? Change name</button>`,
    question: () => {
      const c = game.current || {}, opts = c.options || [], locked = myAns ? myAns.choice : pending;
      if (!inTb()) return `${qhead()}</div><div class="center"><div class="bighex g" style="font-family:Ubuntu,sans-serif;font-weight:700;font-size:40px">VS</div><h1 class="p-h" style="font-size:30px">Tiebreaker time</h1>
        <p style="margin:0;font-size:18px">${esc(Object.values(game.tb || {}).join(' vs '))}</p><p class="muted" style="margin:0">Only the tied players answer this one. Watch the big screen!</p></div>${foot()}`;
      if (inLead()) return `${qhead()}<span class="timer" id="pt">…</span></div><h1 class="p-q">${esc(c.q)}</h1>
        <div class="center"><div class="bighex g"><span id="cd" style="font-family:Ubuntu,sans-serif;font-weight:700;font-size:64px">3</span></div><h1 class="p-h" style="font-size:30px">Get ready…</h1><p class="muted" style="margin:0">The answers appear in a moment.</p></div>${foot()}`;
      if (locked != null) return `${qhead()}<span class="timer" id="pt">–</span></div><div class="tbar" aria-hidden="true"><i id="pb"></i></div>
        <div class="center"><div class="bighex g"><span style="font-family:Ubuntu,sans-serif;font-weight:700;font-size:64px">${LETTERS[locked]}</span></div><h1 class="p-h" style="font-size:32px">Answer locked in</h1>
        <p style="margin:0;font-size:19px">${esc(opts[locked])}</p><p class="muted" style="margin:0">${myAns ? 'Wait for the timer to see if you got it.' : 'Sending…'}</p></div>${foot()}`;
      if (timeUp || api.now() >= endAt()) return `${qhead()}</div><div class="center"><div class="bighex" style="background:#2A2720">${CROSS}</div><h1 class="p-h" style="font-size:32px">Time's up</h1><p class="muted" style="margin:0">${esc(flash) || "You didn't answer this one. Get ready for the next."}</p></div>${foot()}`;
      return `${qhead()}<span class="timer" id="pt">–</span></div><div class="tbar" aria-hidden="true"><i id="pb"></i></div>
        ${c.image ? `<img class="p-img" src="${esc(c.image)}" alt="">` : ''}<h1 class="p-q">${esc(c.q)}</h1>
        <div class="p-opts">${opts.map((o, j) => `<button type="button" class="p-opt" data-c="${j}">${hex(LETTERS[j])}<span>${esc(o)}</span></button>`).join('')}</div>${foot()}`;
    },
    reveal: () => {
      const r = game.reveal || {}, ok = right(), p = mine(), many = (r.answers || []).length > 1;
      if (!inTb()) return `${qhead()}</div><div class="center"><h1 class="p-h" style="font-size:30px">${r.right ? plural(r.right, 'person') + ' got it right' : 'Nobody got it'}</h1><p style="margin:0;font-size:18px">${many ? 'The answers were' : 'The answer was'} <b>${answerText()}</b></p></div><p class="wait">Watch the big screen…</p>`;
      return `${qhead()}</div>
        <div class="center"><div class="bighex" style="${ok ? '' : 'background:#2A2720'}">${ok ? CHECK('#F2B705') : CROSS}</div>
        <h1 class="p-h">${ok ? 'Correct!' : myAns ? 'Not this time' : "Time's up"}</h1>
        <p style="margin:0;font-size:18px">${many ? 'The answers were' : 'The answer was'} <b>${answerText()}</b></p>
        ${ok ? `<div class="badges"><span class="badge">+${POINTS}</span></div>` : ''}</div>
        <div class="scorebox"><div><small>Your score</small><b>${p ? p.score : 0} pts</b></div><div class="rk"><small>This round</small><b>+${ok ? POINTS : 0}</b></div></div>
        <p class="wait">Waiting for the next question…</p>`;
    },
    done: () => { const p = mine(); return `${logo(28)}<div class="center"><div class="bighex g">${CHECK('#111')}</div><h1 class="p-h" style="font-size:34px">That's a wrap!</h1>
      <p style="margin:0;font-size:18px">Thanks for playing, ${esc(me().name)}.</p><p style="margin:0;color:var(--soft)">You scored <b style="color:var(--ink)">${p ? p.score : 0} points</b>.</p>
      <p class="muted" style="margin:0">Eyes on the big screen — the winners are coming up.</p></div>`; },
    drumroll: () => `${logo(28)}<div class="center"><div class="drum" aria-hidden="true"><span></span><span></span><span></span></div><h1 class="p-h" style="font-size:32px">Drum roll, please…</h1><p class="muted" style="margin:0">Look up at the big screen!</p></div>`,
    tie: () => {
      const t = game.tie || {}, names = Object.values(t.names || {}), mineTie = !!t.names?.[uid];
      return `${logo(28)}<div class="center"><div class="bighex g" style="font-family:Ubuntu,sans-serif;font-weight:700;font-size:40px">=</div><h1 class="p-h" style="font-size:34px">It's a tie!</h1>
        <p style="margin:0;font-size:18px">${esc(names.join(' and '))}</p>
        <p class="muted" style="margin:0">${mineTie ? "You're in the tiebreaker. Get your thumbs ready!" : 'A tiebreaker decides the winner. Watch the big screen!'}</p></div>`;
    },
    final: () => {
      const list = standings(scores), p = mine(), winners = list.filter(x => x.pos === 1);
      const head = p?.pos === 1 ? (winners.length > 1 ? "You're a joint winner!" : 'You won!') : 'Quiz over, ' + esc(me().name);
      return `${logo(28)}<div class="center" style="flex:none;margin-top:3vh"><span class="${p?.pos === 1 ? '' : 'muted'}" style="font-family:Ubuntu,sans-serif;font-size:${p?.pos === 1 ? 30 : 16}px;font-weight:700">${head}</span>
        <span class="muted">You finished</span>
        <div class="bighex ${p?.pos === 1 ? '' : 'g'}" style="width:150px;height:170px;${p?.pos === 1 ? 'color:var(--gold)' : ''}"><span style="font-family:Ubuntu,sans-serif;font-weight:700;font-size:${p?.tied ? 34 : 54}px;text-align:center;line-height:1">${esc(placeLabel(p))}</span></div>
        <span style="font-family:Ubuntu,sans-serif;font-weight:700;font-size:30px">${p ? p.score : 0} points</span>
        <span style="color:${p?.pos === 1 ? '#3d2f00' : 'var(--soft)'}">${p ? plural(p.correct, 'right answer') : ''}</span></div>
        <div class="panel" style="padding:14px 18px;border-radius:18px;background:#111"><span class="muted" style="font-size:13px">Top 3</span>
        ${list.slice(0, 3).map(x => `<div class="rrow"><b style="color:${x.pos === 1 ? 'var(--gold)' : 'var(--mute)'};width:auto">${esc(placeLabel(x).replace('Tied ', '='))}</b><span style="color:var(--ink)">${esc(x.name)}${x.uid === uid ? ' (you)' : ''}</span><b style="color:var(--ink)">${x.score}</b></div>`).join('')}</div>
        <p class="wait" style="margin-top:auto">Thanks for playing the ${esc(title())}!</p>`;
    }
  };

  function bind(phase) {
    if (phase === 'join') $('#joinF').onsubmit = async e => {
      e.preventDefault();
      const name = $('#pname').value.trim().replace(/\s+/g, ' ').slice(0, 24);
      if (!name) { $('#jerr').textContent = 'Type your name first.'; return; }
      try { localStorage.setItem('bh-quiz-name', name); } catch {}
      saved = name; flash = '';
      try { await api.set('players/' + uid, { name, joinedAt: TS }); }
      catch { flash = "Couldn't join. Check your connection and try again."; sig = ''; render(); }
    };
    if (phase === 'lobby') $('#rename').onclick = () => api.remove('players/' + uid);
    if (phase === 'question') for (const b of root.querySelectorAll('.p-opt')) b.onclick = () => answer(+b.dataset.c);
  }
  async function answer(choice) {
    if (pending != null || myAns || !game || game.phase !== 'question' || inLead() || api.now() >= endAt() || !inTb()) return;
    pending = choice; render();
    try { navigator.vibrate?.(30); } catch {}
    try { await api.set(`answers/${game.key}/${uid}`, { choice, at: TS }); }
    catch { pending = null; timeUp = true; flash = 'Too late — your answer arrived after the timer.'; render(); }
  }
  function tick() {
    if (game?.phase !== 'question') return;
    const now = api.now();
    if (now < openAt()) { const cd = $('#cd'); if (cd) cd.textContent = Math.max(1, Math.ceil((openAt() - now) / 1000)); return; }
    if ($('#cd')) { render(); return; }               // get-ready just ended: show the answer buttons
    const dur = endAt() - openAt(), rem = endAt() - now;
    const pt = $('#pt'), pb = $('#pb');
    if (pt) pt.textContent = Math.max(0, Math.ceil(rem / 1000)) + 's';
    if (pb) pb.style.width = Math.max(0, Math.min(100, rem / dur * 100)).toFixed(1) + '%';
    if (rem <= 0 && !timeUp && !myAns && pending == null && inTb()) { timeUp = true; render(); }
  }
}
