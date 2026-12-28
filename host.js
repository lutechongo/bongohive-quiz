import { esc, TS, LETTERS, POINTS, MAX_Q, MAX_TB, LEAD_MS, DRUM_MS, DEFAULT_TITLE, plural, standings, placeLabel, ordinal, cleanQ, problems, isRight, hex, initials, shrinkImage } from './core.js';
import { confetti, drumroll } from './fx.js';
import { applyGame, setScreenPref, themeBtn, svg } from './theme.js';

const SAMPLE = `Q: Sample — Which department ran the most events in 2026?
A: Entrepreneurship
B: Innovation
*C: Coworking
D: Marketing

Q: Sample — How many questions are in tonight's quiz?
A: 10
*B: 15
C: 20

Q: Sample — True or false: every right answer earns 20 points.
*A: True
B: False`;
const SAMPLE_TB = `Q: Tiebreaker sample — What year was BongoHive founded?
A: 2008
*B: 2011
C: 2014
D: 2017`;

/** Text format: "Q: question", then options "A: …" with a * before every right one, a blank line between questions. */
export function parseText(txt) {
  const out = [];
  for (const block of String(txt).replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    let q = '', options = [], answers = [], letters = '';
    for (const l of lines) {
      const m = l.match(/^(\*)?\s*([A-Da-d])\s*[).:\-]\s*(.+?)\s*(\*|\(correct\))?$/);
      const ans = l.match(/^(?:answers?|correct)\s*[:\-]\s*([A-Da-d][A-Da-d,\s&and]*)$/i);
      if (ans) letters = ans[1].toUpperCase();
      else if (m && q) { if (m[1] || m[4]) answers.push(options.length); options.push(m[3]); }
      else if (!q) q = l.replace(/^(?:q(?:uestion)?\s*\d*\s*[:.)-]|\d+\s*[.):-])\s*/i, '');
      else q += ' ' + l;
    }
    if (letters) answers = [...letters.replace(/[^A-D]/g, '')].map(c => LETTERS.indexOf(c));
    options = options.slice(0, 4); answers = answers.filter(j => j < options.length);
    if (q && options.length >= 2) out.push({ q, options, answers });
  }
  return out;
}
export const toText = qs => qs.map(x => ['Q: ' + x.q, ...x.options.map((o, j) => `${x.answers.includes(j) ? '*' : ''}${LETTERS[j]}: ${o}`)].join('\n')).join('\n\n');

export function start(api, root, opts = {}) {
  const mode = opts.mode === 'edit' ? 'edit' : 'run';
  let game = null, players = {}, scores = {}, quiz = {}, answered = 0;
  let answeredSet = new Set(), pushedTitle = null;
  // Your drum roll clip, downloaded and decoded as soon as the host screen opens, so it plays instantly on the click.
  let drumCtx = null, drumBuf = null, drumLoad = null;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      drumCtx = new AC();
      drumLoad = fetch('drumroll.mp3').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
        .then(ab => new Promise((res, rej) => drumCtx.decodeAudioData(ab, res, rej)))
        .then(b => { drumBuf = b; window.__drum = 'ready'; })
        .catch(e => { console.warn('Drum roll clip could not load:', e); window.__drum = 'failed'; });
    }
  } catch {}
  let tab = mode, draft = null, saveTimer = null, saveState = '', revealing = false, lastKey = null, unAns = null, ansKey = null, armed = null;
  let renderedFor = '', lastChips = '', confettiFor = '', drumTimer = null, shownTheme = null;
  const qrNode = document.createElement('div'); qrNode.className = 'qr';
  let qrFor = '';
  const $ = s => root.querySelector(s);
  const playerUrl = () => { if (opts.joinUrl) return opts.joinUrl; const u = new URL(location.href); u.hash = ''; return u.href.replace(/index\.html$/, ''); };
  const listOf = k => (quiz[k] ? (Array.isArray(quiz[k]) ? quiz[k] : Object.values(quiz[k])) : []).map(cleanQ);
  const mainQs = () => listOf('questions');
  const tbQs = () => listOf('tiebreakers');
  const ready = list => list.filter(q => !problems(q).length);
  const seconds = () => Math.min(120, Math.max(10, +quiz.seconds || 30));
  const title = () => String(quiz.title || '').trim() || DEFAULT_TITLE;
  const openAt = () => (game.startedAt || api.now()) + (game.leadMs || 0);
  const endAt = () => (game.startedAt || api.now()) + (game.durationMs || 30000);
  const inLead = () => game?.phase === 'question' && api.now() < openAt();
  const participants = () => (game?.kind === 'tb' && game.tb ? Object.keys(game.tb) : Object.keys(players));

  const demoBanner = () => api.demo ? `<div class="banner">Demo mode — this only works in tabs on this computer.</div>` : '';
  boot();

  function boot() {
    root.innerHTML = `<div class="host">${demoBanner()}<header class="bar"><img src="logo-white.png" alt="BongoHive" class="logo">
      <button type="button" class="sm" id="backBtn">← Games</button>
      ${mode === 'run' ? `<span class="pill">Room <b style="letter-spacing:2px">${esc(opts.code || '')}</b></span>` : `<b style="font-family:Ubuntu,sans-serif;font-size:18px">Edit questions <span class="muted" id="qcount"></span></b>`}
      <div class="bar-r"><span id="conn"></span>${mode === 'run' ? '<span id="thmSlot"></span><button type="button" class="sm" id="fs">Full screen</button>' : '<span id="edActs"></span>'}</div></header>
      <main class="stage" id="run" ${mode === 'run' ? '' : 'hidden'}></main><main class="editor" id="edit" ${mode === 'edit' ? '' : 'hidden'}></main></div>`;
    $('#fs')?.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {}); });
    $('#backBtn').onclick = async e => {
      if (saveTimer) { clearTimeout(saveTimer); await save(); }
      if (mode === 'run' && game?.phase && !['lobby', 'done', 'final'].includes(game.phase) && e.currentTarget.dataset.armed !== '1') return twoTap(e.currentTarget, 'Tap again to leave', () => opts.onBack?.());
      opts.onBack?.();
    };
    api.onConnection(ok => { const c = $('#conn'); if (c) { c.className = ok ? '' : 'pill off'; c.textContent = ok ? '' : 'Offline — reconnecting…'; } });
    api.on('quiz', v => { quiz = v || {}; document.title = title() + ' · BH Fun'; if (mode === 'run' && (!game || !game.phase || game.phase === 'lobby') && pushedTitle !== title()) { pushedTitle = title(); api.update('game', { title: title(), description: String(quiz.description || '') }).catch(() => {}); } const qcEl = $('#qcount'); if (qcEl) qcEl.textContent = mainQs().length ? `(${mainQs().length})` : ''; if (tab === 'edit' && !draft) renderEdit(); if (tab === 'run') renderRun(); });
    api.on('game', v => {
      game = v;
      if (mode === 'run') { const th = game?.theme === 'light' ? 'light' : 'dark'; if (th !== shownTheme) { shownTheme = th; applyGame(th, opts.themeEl || document.body); const sl = $('#thmSlot'); if (sl) { sl.innerHTML = themeBtn(th); sl.firstChild.onclick = () => { const n = th === 'light' ? 'dark' : 'light'; if (!opts.preview) setScreenPref(n); api.update('game', { theme: n }); }; } renderedFor = ''; } }
      watchAnswers(); renderRun();
    });
    if (mode === 'edit') api.on('meta', m => editActs(m || {}));
    api.on('players', v => { players = v || {}; renderRun(); });
    api.on('scores', v => { scores = v || {}; if (['done', 'tie', 'final'].includes(game?.phase)) { renderedFor = ''; renderRun(); } });
    setInterval(tick, 200);
    document.addEventListener('keydown', e => {
      if (tab !== 'run' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') { const b = $('#run [data-primary]:not(:disabled)'); if (b) { e.preventDefault(); b.click(); } }
    });
  }
  function setTab(t) {
    if (t === 'run' && saveTimer) { clearTimeout(saveTimer); save(); }
    tab = t;
    for (const b of root.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', b.dataset.tab === t);
    $('#run').hidden = t !== 'run'; $('#edit').hidden = t !== 'edit';
    if (t === 'edit') { draft = null; renderEdit(); } else { renderedFor = ''; renderRun(); }
  }
  function watchAnswers() {
    const key = game?.phase === 'question' || game?.phase === 'reveal' ? game.key : null;
    if (key === ansKey) return;
    unAns?.(); unAns = null; ansKey = key; answered = 0; answeredSet = new Set();
    if (key != null) unAns = api.on('answers/' + key, v => {
      const ps = new Set(participants());
      answeredSet = new Set(v ? Object.keys(v).filter(u => game?.kind !== 'tb' || ps.has(u)) : []);
      answered = answeredSet.size;
      const el = $('#ans'); if (el) el.textContent = answered; drawAvatars();
    });
  }

  /* ---------- run ---------- */
  function renderRun() {
    if (!$('#run') || tab !== 'run') return;
    const phase = game?.phase || 'lobby';
    if (phase === 'lobby') return renderLobby();
    const sig = [phase, game.key, inLead(), phase === 'reveal' ? JSON.stringify(game.reveal) : '', ['done', 'tie', 'final'].includes(phase) ? JSON.stringify(scores) + JSON.stringify(game.tie) : ''].join('|');
    if (sig === renderedFor) { const t = $('#tot'); if (t) t.textContent = participants().length; drawAvatars(); return; }
    renderedFor = sig;
    const views = { question: questionView, reveal: revealView, done: doneView, drumroll: drumView, tie: tieView, final: finalView };
    $('#run').innerHTML = (views[phase] || doneView)();
    bindRun(); drawAvatars(); tick();
    if (phase === 'final' && confettiFor !== game.startedAt + '' && !opts.preview) { confettiFor = game.startedAt + ''; confetti({ count: 320 }); }
  }
  function renderLobby() {
    const run = $('#run'), list = Object.values(players).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
    const n = list.length, shown = list.slice(-40), more = n - shown.length, all = mainQs(), ok = ready(all), bad = all.length - ok.length;
    if (renderedFor !== 'lobby') {
      renderedFor = 'lobby'; lastChips = '';
      run.innerHTML = `<section class="lobby2"><div class="jl"><div><h1 class="jtitle" id="ltitle">Join <em>${esc(title())}</em></h1><p class="lead2" id="ldesc">${esc(String(quiz.description || '').trim() || 'Type your name on your phone and you\'re in.')}</p></div>
        <div class="jrow"><div id="qrslot"></div><div class="join-t"><span class="scan"><svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2M7 12h10"/></svg>Scan with your phone camera</span><span class="muted">No camera? Go to</span><b class="url" id="url"></b>${opts.code ? `<span class="muted">and enter the code</span><b class="rcode">${esc(opts.code)}</b>` : ''}</div></div></div>
        <div class="panel players"><div class="ph"><span>Players in</span><b class="count" id="pc">0</b></div><div class="chips" id="chips"></div>
        <div class="pf"><span class="muted" id="qinfo"></span><button type="button" class="gold xl" id="startBtn" data-primary>Start quiz</button></div></div></section>
        <div class="foot"><button type="button" class="sm" id="clearBtn">Clear players</button><span class="muted" style="font-size:14px">Tip: press the right arrow or space bar to move on</span></div>`;
      $('#qrslot').replaceWith(qrNode);
      $('#startBtn').onclick = startQuiz;
      $('#clearBtn').onclick = e => twoTap(e.currentTarget, 'Tap again to remove everyone', () => api.update('', { players: null, scores: null, answers: null }));
    }
    const url = playerUrl();
    $('#url').textContent = api.demo ? 'Demo: open the join page in a second tab' : (opts.joinLabel || url.replace(/^https?:\/\//, '').replace(/\/$/, ''));
    drawQR(url);
    $('#pc').textContent = n;
    const lt = $('#ltitle em'); if (lt && lt.textContent !== title()) lt.textContent = title();
    const chips = shown.map(p => `<span class="chip">${esc(p.name)}</span>`).join('') + (more > 0 ? `<span class="chip more">+ ${more} more</span>` : '') + (n ? '' : '<span class="muted">Names appear here as people join</span>');
    if (chips !== lastChips) { lastChips = chips; $('#chips').innerHTML = chips; }
    $('#qinfo').textContent = !all.length ? 'This game has no questions yet. Go back and edit it.' : bad ? `${plural(bad, 'question')} not finished yet. Go back and edit the game.` : `${plural(ok.length, 'question')} · ${seconds()} seconds each`;
    $('#qinfo').style.color = bad ? 'var(--bad)' : '';
    $('#startBtn').disabled = !all.length || !!bad || !n;
  }
  function drawQR(url) {
    if (qrFor === url) return;
    if (!window.qrcode) { setTimeout(() => drawQR(url), 400); return; }
    try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); qrNode.innerHTML = q.createSvgTag({ cellSize: 8, margin: 0, scalable: true }); }
    catch { qrNode.textContent = 'QR code unavailable'; }
    qrFor = url;
  }
  function drawAvatars() {
    const box = $('#avs'); if (!box || game?.phase !== 'question') return;
    const ids = participants(), done = ids.filter(u => answeredSet.has(u)), wait = ids.filter(u => !answeredSet.has(u));
    const order = [...done, ...wait], shown = order.slice(0, 36), name = u => players[u]?.name || game.tb?.[u] || 'Player';
    const html = shown.map(u => `<span class="av ${answeredSet.has(u) ? 'on' : ''}" title="${esc(name(u))}">${esc(initials(name(u)))}</span>`).join('') + (order.length > 36 ? `<span class="av more">+${order.length - 36}</span>` : '');
    if (box.innerHTML !== html) box.innerHTML = html;
  }
  const prog = (i, total) => `<div class="prog" aria-hidden="true">${Array.from({ length: total }, (_, j) => `<i class="${j < i ? 'done' : j === i ? 'now' : ''}"></i>`).join('')}</div>`;
  const tbNames = () => Object.values(game.tb || {}).map(String);
  const qtop = right => `<div class="qtop">${game.kind === 'tb'
    ? `<span class="qn gold-t">Tiebreaker ${game.index + 1}</span><span class="muted" style="flex:1">${esc(tbNames().join(' vs '))}</span>`
    : `<span class="qn">Question ${game.index + 1} <span class="muted">of ${game.total}</span></span>${prog(game.index, game.total)}`}${right}</div>`;
  function questionView() {
    const c = game.current || {}, opts = c.options || [], lead = inLead();
    return `<section style="display:contents">${qtop(`<span class="answered"><b id="ans">${answered}</b> of <span id="tot">${participants().length}</span> people have answered</span>`)}
      <div class="qrow">${c.image ? `<img class="qimg" src="${esc(c.image)}" alt="">` : ''}<h1 class="qtext">${esc(c.q)}</h1><div class="ring ${lead ? 'lead' : ''}" id="ring"><svg viewBox="0 0 150 150" aria-hidden="true"><circle class="tr" cx="75" cy="75" r="66"></circle><circle class="arc" id="arc" cx="75" cy="75" r="66"></circle></svg><div class="ringn"><b id="secs">${seconds()}</b><span id="secsL">seconds</span></div></div></div>
      ${lead ? `<div class="getready"><b id="cdBig">3</b><span>Get ready…</span></div>`
             : `<div class="opts">${opts.map((o, j) => `<div class="opt"><div class="or">${hex(LETTERS[j])}<span class="ot">${esc(o)}</span></div></div>`).join('')}</div>`}
      <div class="avs" id="avs" aria-label="Who has answered"></div>
      <div class="qfoot"><span class="muted">${game.kind === 'tb' ? 'Only the tied players answer this one' : `${POINTS} points for each right answer`}</span><div class="erow"><button type="button" class="sm" id="stopBtn">Stop quiz</button><button type="button" id="revealBtn" data-primary ${lead ? 'disabled' : ''}>Reveal now</button></div></div></section>`;
  }
  function revealView() {
    const c = game.current || {}, r = game.reveal || {}, counts = r.counts || [], right = r.answers || [], max = Math.max(1, ...counts);
    const last = game.kind === 'tb' || game.index + 1 >= game.total;
    const label = game.kind === 'tb' ? 'See who won' : last ? 'Finish quiz' : 'Next question';
    return `<section style="display:contents">${qtop(`<span class="pill" style="font-size:16px;background:var(--gold);color:#111;font-weight:700">Time's up</span><span class="answered"><b>${r.answered || 0}</b> answered</span>`)}
      <h1 class="qtext" style="font-size:clamp(26px,3vw,48px)">${esc(c.q)}</h1>
      <div class="opts">${(c.options || []).map((o, j) => { const ok = right.includes(j), k = counts[j] || 0; return `<div class="opt ${ok ? 'right' : 'wrong'}"><div class="or">${hex(LETTERS[j], ok ? 'inv' : 'dim')}<span class="ot">${esc(o)}</span><span class="oc">${ok ? '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5 9.5 18 20 6"/></svg>' : ''}${k}</span></div><div class="obar"><i style="width:${(k / max * 100).toFixed(0)}%"></i></div></div>`; }).join('')}</div>
      <div class="panel fast"><div class="ft"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="var(--goldT)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5 9.5 18 20 6"/></svg>
        ${r.right ? `<span><b style="font-family:Ubuntu,sans-serif">${plural(r.right, 'person')}</b> got it right <b class="gold-t">+${POINTS} each</b></span>` : '<span class="muted">Nobody got this one right.</span>'}</div>
        <div class="erow"><button type="button" class="sm" id="stopBtn">Stop quiz</button><button type="button" class="gold xl" id="nextBtn" data-primary>${label}</button></div></div></section>`;
  }
  function doneView() {
    const n = Object.keys(scores).length || Object.keys(players).length;
    return `<section class="wrap-s"><img src="mark-white.png" alt="" class="wrap-mark"><h1 class="big">That's a wrap!</h1>
      <p class="lead" style="margin:0">Thank you for playing the ${esc(title())}.<br>${plural(n, 'player')} · ${plural(game.total || mainQs().length, 'question')}</p>
      <p class="muted" style="margin:8px 0 0">Ready for the moment of truth?</p>
      <button type="button" class="gold xl" id="drumBtn" data-primary>Reveal the winners</button></section>
      <div class="foot"><button type="button" class="sm" id="stopBtn">Back to lobby</button><span class="muted" style="font-size:14px">Turn the sound up for the drum roll</span></div>`;
  }
  const drumView = () => `<section class="wrap-s"><div class="drum" aria-hidden="true"><span></span><span></span><span></span></div><h1 class="big">Drum roll, please…</h1><p class="lead" style="margin:0">And the winner is…</p></section>`;
  function tieView() {
    const t = game.tie || {}, names = Object.values(t.names || {}), left = tbQs().length - (game.tbUsed || 0), okLeft = ready(tbQs().slice(game.tbUsed || 0)).length;
    return `<section class="wrap-s"><h1 class="big">It's a <em>tie!</em></h1>
      <p class="lead" style="margin:0">${esc(names.join(' and '))} are level on ${t.score ?? ''} points.</p>
      <div class="tiechips">${names.map(nm => `<span class="tiechip">${hex('1', 'inv')}${esc(nm)}</span>`).join('')}</div>
      ${okLeft ? `<p class="muted" style="margin:0">Time for a tiebreaker. Only ${esc(names.join(' and '))} answer.</p>
        <button type="button" class="gold xl" id="tbBtn" data-primary>Start tiebreaker</button>`
      : `<p class="muted" style="margin:0">${left ? 'The remaining tiebreaker questions are not finished.' : 'No tiebreaker questions left.'}</p>`}
      <button type="button" class="${okLeft ? '' : 'gold xl'}" id="jointBtn" ${okLeft ? '' : 'data-primary'}>Crown joint winners</button></section>`;
  }
  function finalView() {
    const list = standings(scores), groups = [];
    for (const p of list) { const g = groups.find(x => x.pos === p.pos); if (g) g.ps.push(p); else groups.push({ pos: p.pos, ps: [p] }); }
    const top = groups.slice(0, 3), slot = [top[1], top[0], top[2]], cls = ['p2', 'p1', 'p3'];
    const shown = new Set(top.flatMap(g => g.ps.map(p => p.uid))), rest = list.filter(p => !shown.has(p.uid));
    const winners = top[0]?.ps || [];
    const head = !winners.length ? 'Thanks for playing!' : winners.length > 1 ? `Joint winners: <em>${esc(winners.map(p => p.name).join(' & '))}</em>!` : `Congratulations, <em>${esc(winners[0].name)}</em>!`;
    return `<h1 class="big fhead">${head}</h1>
      <section class="final"><div class="podium">${slot.map((g, k) => g ? `<div class="pod ${cls[k]} show">
        ${k === 1 ? '<svg width="54" height="40" viewBox="0 0 54 40" aria-hidden="true"><path d="M4 36 0 8l15 12L27 0l12 20L54 8l-4 28z" fill="#F2B705"/></svg>' : ''}
        <span class="nm">${esc(g.ps.map(p => p.name).join(' & '))}</span><span class="pt">${g.ps.length > 1 ? 'Joint ' + ordinal(g.pos) + ' · ' : ''}${g.ps[0].score} pts</span><div class="blk">${hex(g.pos)}</div></div>` : '<div></div>').join('')}</div>
      ${rest.length ? `<div class="rest2"><span class="muted">The rest of the Hive</span>${rest.slice(0, 12).map(p => `<span class="rchip"><b>${esc(placeLabel(p).replace('Tied ', '='))}</b>${esc(p.name)}<b>${p.score}</b></span>`).join('')}${rest.length > 12 ? `<span class="muted">+ ${rest.length - 12} more</span>` : ''}</div>` : ''}</section>
      <div class="foot"><button type="button" class="sm" id="confBtn">More confetti</button><button type="button" class="gold xl" id="newBtn" data-primary>New game</button></div>`;
  }
  function bindRun() {
    const on = (id, fn) => { const b = $(id); if (b) b.onclick = fn; };
    on('#revealBtn', doReveal); on('#nextBtn', next); on('#drumBtn', startDrum); on('#tbBtn', startTiebreak);
    on('#jointBtn', () => api.update('game', { phase: 'final', startedAt: TS }));
    on('#confBtn', () => confetti({ count: 260 }));
    on('#stopBtn', e => twoTap(e.currentTarget, 'Tap again to stop', () => api.set('game', { phase: 'lobby', title: title(), description: String(quiz.description || ''), theme: game?.theme || 'dark' })));
    on('#newBtn', e => twoTap(e.currentTarget, 'Tap again — scores will be cleared', () => api.update('', { game: { phase: 'lobby', title: title(), description: String(quiz.description || ''), theme: game?.theme || 'dark' }, answers: null, scores: null })));
  }
  function twoTap(btn, msg, fn) {
    if (armed === btn) { armed = null; fn(); return; }
    armed = btn; const old = btn.textContent; btn.textContent = msg;
    setTimeout(() => { if (armed === btn) { armed = null; btn.textContent = old; } }, 3000);
  }
  function tick() {
    if (tab !== 'run' || !game) return;
    if (game.phase === 'drumroll' && !drumTimer && api.now() > (game.startedAt || 0) + DRUM_MS + 1500) finishDrum();
    if (game.phase !== 'question') return;
    const now = api.now(), lead = now < openAt();
    if (lead !== $('#ring')?.classList.contains('lead')) { renderRun(); return; }
    const el = $('#secs'), arc = $('#arc'), dur = endAt() - openAt();
    if (lead) { const cd = $('#cdBig'); if (cd) cd.textContent = Math.max(1, Math.ceil((openAt() - now) / 1000)); if (arc) arc.style.strokeDashoffset = '0'; return; }
    const rem = endAt() - now, s = Math.max(0, Math.ceil(rem / 1000));
    if (el) el.textContent = s;
    if (arc) arc.style.strokeDashoffset = (415 * (1 - Math.max(0, rem) / dur)).toFixed(1);
    $('#ring')?.classList.toggle('low', s <= 5);
    const n = participants().length;
    if (rem < -1500 || (n > 0 && answered >= n && now > openAt() + 1000)) doReveal();
  }
  function questionPayload(kind, i, extra = {}) {
    const q = (kind === 'tb' ? tbQs() : mainQs())[i];
    return { phase: 'question', kind, index: i, key: (kind === 'tb' ? 'tb' : '') + i, total: ready(mainQs()).length, current: { q: q.q, options: q.options, ...(q.image ? { image: q.image } : {}) },
      startedAt: TS, leadMs: LEAD_MS, durationMs: LEAD_MS + seconds() * 1000, reveal: null, tbUsed: game?.tbUsed || 0, title: title(), theme: game?.theme || 'dark', ...extra };
  }
  async function startQuiz() {
    const ok = ready(mainQs()); if (!ok.length || ok.length !== mainQs().length) return;
    lastKey = null;
    await api.update('', { answers: null, scores: null, game: { ...questionPayload('main', 0), tbUsed: 0 } });
  }
  async function next() {
    if (!game) return;
    if (game.kind === 'tb') return startDrum();
    if (game.index + 1 >= game.total) { await api.update('game', { phase: 'done', reveal: null }); return; }
    await api.set('game', questionPayload('main', game.index + 1));
  }
  async function doReveal() {
    if (revealing || game?.phase !== 'question' || lastKey === game.key) return;
    revealing = true; const key = game.key; lastKey = key;
    try {
      const q = (game.kind === 'tb' ? tbQs() : mainQs())[game.index] || { answers: [] };
      const ans = (await api.get('answers/' + key)) || {}, prev = (await api.get('scores')) || {};
      const who = new Set(participants()), limit = endAt() + 2000, open = openAt();
      const counts = (game.current?.options || []).map(() => 0);
      let right = 0, n = 0;
      for (const [uid, a] of Object.entries(ans)) {
        if (!a || typeof a.choice !== 'number' || (game.kind === 'tb' && !who.has(uid))) continue;
        n++; if (a.choice < counts.length) counts[a.choice]++;
        if (isRight(q, a.choice) && a.at <= limit) right++;
      }
      const up = {};
      for (const uid of who) {
        const a = ans[uid], p = prev[uid] || {}, ok = !!a && isRight(q, a.choice) && a.at <= limit;
        up['scores/' + uid] = { name: String(players[uid]?.name || p.name || 'Player'), score: (+p.score || 0) + (ok ? POINTS : 0), correct: (+p.correct || 0) + (ok ? 1 : 0) };
      }
      up['game/phase'] = 'reveal';
      up['game/reveal'] = { key, answers: q.answers, counts, answered: n, right };
      await api.update('', up);
    } catch (e) { console.error(e); lastKey = null; }
    finally { revealing = false; }
  }
  async function startDrum() {
    clearTimeout(drumTimer);
    try { drumCtx?.resume?.(); } catch {}                       // must happen inside the click
    if (!drumBuf && drumLoad) await Promise.race([drumLoad, new Promise(r => setTimeout(r, 4000))]);
    let usedClip = false;
    if (drumCtx && drumBuf) {
      try {
        const src = drumCtx.createBufferSource(); src.buffer = drumBuf; src.connect(drumCtx.destination); src.start();
        usedClip = true; window.__drum = 'clip';
      } catch (e) { console.warn(e); }
    }
    if (!usedClip) { drumroll(DRUM_MS / 1000); window.__drum = 'synth'; }
    drumTimer = setTimeout(finishDrum, DRUM_MS);                 // winners appear on the cymbal crash
    await api.update('game', { phase: 'drumroll', startedAt: TS, reveal: null });
  }
  async function finishDrum() {
    clearTimeout(drumTimer); drumTimer = 'done';
    setTimeout(() => { drumTimer = null; }, 3000);
    if (game?.phase !== 'drumroll') return;
    const list = standings((await api.get('scores')) || {}), top = list.filter(p => p.pos === 1);
    const tbLeft = ready(tbQs().slice(game.tbUsed || 0)).length;
    if (top.length > 1 && tbLeft) {
      await api.update('game', { phase: 'tie', tie: { score: top[0].score, names: Object.fromEntries(top.map(p => [p.uid, p.name])) } });
    } else await api.update('game', { phase: 'final', startedAt: TS });
  }
  async function startTiebreak() {
    const t = game?.tie; if (!t) return;
    let i = game.tbUsed || 0; const tbs = tbQs();
    while (i < tbs.length && problems(tbs[i]).length) i++;
    if (i >= tbs.length) return;
    lastKey = null;
    await api.set('game', questionPayload('tb', i, { tb: t.names, tbUsed: i + 1, tie: t }));
  }

  /* ---------- editor top bar: status, Preview, Publish or Run ---------- */
  const EYE = 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6', SEND = 'M4 12l16-8-6 16-2.5-6.5z';
  async function editActs(m) {
    const el = $('#edActs'); if (!el) return;
    const pub = (m.status || 'published') === 'published', played = pub && await opts.played?.();
    el.innerHTML = `<span class="st ${pub ? (played ? 'played' : 'pub') : 'draft'}">${pub ? (played ? 'Played' : 'Published') : 'Draft'}</span>
      <button type="button" class="sm" id="hlpB" title="How BH Fun works" aria-label="How BH Fun works">?</button>
      <button type="button" class="sm" id="prvB">${svg(EYE, 16)} Preview</button>
      ${pub ? `<button type="button" class="gold sm" id="runB">${played ? 'Rerun' : 'Run'}</button>` : `<button type="button" class="gold sm" id="pubB">${svg(SEND, 16, '#111')} Publish</button>`}`;
    const go = async fn => { if (saveTimer) { clearTimeout(saveTimer); await save(); } fn?.(); };
    $('#hlpB').onclick = () => opts.onHelp?.();
    $('#prvB').onclick = () => go(opts.onPreview);
    $('#pubB')?.addEventListener('click', () => go(opts.onPublish));
    $('#runB')?.addEventListener('click', () => go(opts.onRun));
  }

  /* ---------- question editor ---------- */
  const toDraft = q => ({ q: q.q, image: q.image || '', options: q.options.length >= 2 ? [...q.options] : [...q.options, '', ''].slice(0, Math.max(2, q.options.length)), answers: [...q.answers] });
  const blank = () => ({ q: '', options: ['', '', ''], answers: [] });
  function renderEdit() {
    if (!draft) draft = { questions: mainQs().map(toDraft), tiebreakers: tbQs().map(toDraft), seconds: seconds(), title: title(), description: String(quiz.description || '') };
    const sec = (key, heading, max, hint, add) => `<section class="esec"><div class="erow" style="justify-content:space-between"><h3>${heading} <span class="muted">(${draft[key].length})</span></h3></div>
      ${hint ? `<p class="hint">${hint}</p>` : ''}<div class="cards">${draft[key].map((q, i) => card(key, q, i)).join('')}</div>
      <div class="erow"><button type="button" class="gold" data-act="addQ" data-list="${key}" ${draft[key].length >= max ? 'disabled' : ''}>${add}</button>
      ${draft[key].length ? '' : `<button type="button" data-act="sample" data-list="${key}">Load sample ${key === 'tiebreakers' ? 'tiebreaker' : 'questions'}</button>`}</div></section>`;
    $('#edit').innerHTML = `<div class="erow" style="justify-content:space-between"><h2>Questions</h2><span class="status" id="saveMsg"></span></div>
      <div class="panel erow" style="padding:16px 18px"><label style="font-weight:500" for="titleIn">Quiz title</label><input id="titleIn" value="${esc(draft.title)}" maxlength="60" style="flex:1;min-width:220px" placeholder="${esc(DEFAULT_TITLE)}">
        <span class="hint" style="flex-basis:100%">Shown on the big screen and on everyone's phone.</span>
        <label style="font-weight:500" for="descIn">Description</label><input id="descIn" value="${esc(draft.description)}" maxlength="140" style="flex:1;min-width:220px" placeholder="e.g. Questions about our year. Fastest right answers win.">
        <span class="hint" style="flex-basis:100%">Shown on phones when people join.</span></div>
      <div class="panel erow" style="padding:16px 18px"><label class="erow" style="font-weight:500" for="secsIn">Seconds per question</label><input id="secsIn" type="number" min="10" max="120" value="${draft.seconds}" style="width:96px">
        <span class="hint">Every question starts with a 3-second "get ready", then players get this long to answer.</span></div>
      ${sec('questions', 'Quiz questions', MAX_Q, 'Tick <b>Correct</b> on the right answer. You can tick more than one if several answers count.', '+ Add question')}
      ${sec('tiebreakers', 'Tiebreaker questions', MAX_TB, 'Only used if two or more people tie for 1st place. Only the tied players answer them, one at a time, until there is a winner. Add as many as you like.', '+ Add tiebreaker')}
      <details class="panel"><summary style="cursor:pointer;font-weight:500">Paste questions from text</summary>
        <p class="hint" style="margin:12px 0">For pasting a ready-made list. Put * before each right answer and leave a blank line between questions.</p>
        <textarea id="imp" rows="8" placeholder="Q: Where did we hold the Q2 meeting?&#10;A: Lusaka&#10;*B: Siavonga&#10;C: Livingstone"></textarea>
        <div class="erow" style="margin-top:10px"><button type="button" data-act="imp" data-list="questions">Add as quiz questions</button><button type="button" data-act="imp" data-list="tiebreakers">Add as tiebreakers</button><button type="button" data-act="exp">Copy all as text</button><span class="status" id="impMsg"></span></div></details>`;
    showSave(); bindEdit();
  }
  function card(list, q, i) {
    const n = draft[list].length, p = problems(q), started = q.q || q.options.some(Boolean);
    return `<article class="qcard ${started && p.length ? 'problem' : ''}" data-list="${list}" data-i="${i}">
      <div class="qch"><b>${list === 'tiebreakers' ? 'Tiebreaker' : 'Question'} ${i + 1}</b><div class="erow">
        <button type="button" class="sm" data-act="up" ${i ? '' : 'disabled'} aria-label="Move up">Move up</button><button type="button" class="sm" data-act="down" ${i < n - 1 ? '' : 'disabled'} aria-label="Move down">Move down</button><button type="button" class="sm danger" data-act="del">Delete</button></div></div>
      <input class="qin" data-f="q" value="${esc(q.q)}" placeholder="Type the question" aria-label="Question">
      <div class="qpic">${q.image ? `<img src="${esc(q.image)}" alt="Picture for question ${i + 1}"><button type="button" class="sm danger" data-act="rmPic">Remove picture</button>` : `<label class="sm picbtn"><input type="file" accept="image/*" data-f="pic" hidden>+ Add a picture</label><span class="hint">Optional. Shows on the big screen above the options.</span>`}</div>
      <div class="olist">${q.options.map((o, j) => `<div class="orow ${q.answers.includes(j) ? 'ok' : ''}">${hex(LETTERS[j])}
        <input data-f="o" data-j="${j}" value="${esc(o)}" placeholder="Option ${LETTERS[j]}" aria-label="Option ${LETTERS[j]}">
        <label class="ctog"><input type="checkbox" data-f="c" data-j="${j}" ${q.answers.includes(j) ? 'checked' : ''}>Correct</label>
        ${q.options.length > 2 ? `<button type="button" class="sm x" data-act="rmOpt" data-j="${j}" aria-label="Remove option ${LETTERS[j]}">×</button>` : '<span></span>'}</div>`).join('')}</div>
      ${q.options.length < 4 ? `<button type="button" class="sm addopt" data-act="addOpt">+ Add option</button>` : ''}
      <p class="qerr">${started && p.length ? 'To finish this one: ' + p.join(', ') + '.' : !started ? 'Type a question, fill in at least two options, and tick the right answer.' : ''}</p></article>`;
  }
  function showSave() { const m = $('#saveMsg'); if (!m) return; m.textContent = saveState === 'saving' ? 'Saving…' : saveState === 'error' ? "Couldn't save — check your connection" : saveState === 'saved' ? 'All changes saved' : ''; m.className = 'status ' + (saveState === 'error' ? 'bad' : saveState === 'saved' ? 'ok' : ''); }
  function changed() { saveState = 'saving'; showSave(); const qc = $('#qcount'); if (qc && draft) qc.textContent = draft.questions.length ? `(${draft.questions.length})` : ''; clearTimeout(saveTimer); saveTimer = setTimeout(save, 900); }
  const compact = list => list.map(q => {
    const options = [], map = {};
    q.options.forEach((o, j) => { if (String(o).trim()) { map[j] = options.length; options.push(String(o).trim()); } });
    return { q: String(q.q).trim(), options, answers: q.answers.map(j => map[j]).filter(j => j != null), ...(q.image ? { image: q.image } : {}) };
  }).filter(q => q.q || q.options.length);
  async function save() {
    saveTimer = null; if (!draft) return;
    try {
      await api.set('quiz', { title: String(draft.title || '').trim().slice(0, 60), description: String(draft.description || '').trim().slice(0, 140), questions: compact(draft.questions), tiebreakers: compact(draft.tiebreakers), seconds: Math.min(120, Math.max(10, +draft.seconds || 30)), updatedAt: TS });
      saveState = 'saved';
    } catch { saveState = 'error'; }
    showSave();
  }
  function refreshCard(el) {
    const q = draft[el.dataset.list][+el.dataset.i], p = problems(q), started = q.q || q.options.some(Boolean);
    el.classList.toggle('problem', !!(started && p.length));
    el.querySelector('.qerr').textContent = started && p.length ? 'To finish this one: ' + p.join(', ') + '.' : !started ? 'Type a question, fill in at least two options, and tick the right answer.' : '';
    el.querySelectorAll('.orow').forEach((r, j) => r.classList.toggle('ok', q.answers.includes(j)));
  }
  function bindEdit() {
    const ed = $('#edit');
    ed.oninput = e => {
      const t = e.target;
      if (t.id === 'secsIn') { draft.seconds = +t.value; changed(); return; }
      if (t.id === 'titleIn') { draft.title = t.value; changed(); return; }
      if (t.id === 'descIn') { draft.description = t.value; changed(); return; }
      const c = t.closest('.qcard'); if (!c || !t.dataset.f || t.dataset.f === 'c') return;
      const q = draft[c.dataset.list][+c.dataset.i];
      if (t.dataset.f === 'q') q.q = t.value; else q.options[+t.dataset.j] = t.value;
      refreshCard(c); changed();
    };
    ed.onchange = async e => {
      const t = e.target;
      if (t.dataset.f === 'pic') {
        const c = t.closest('.qcard'), q = draft[c.dataset.list][+c.dataset.i], f = t.files?.[0]; if (!f) return;
        try { q.image = await shrinkImage(f); changed(); renderEdit(); }
        catch { const m = c.querySelector('.qerr'); if (m) m.textContent = "Couldn't use that picture. Try a JPG or PNG photo."; }
        return;
      }
      if (t.dataset.f !== 'c') return;
      const c = t.closest('.qcard'), q = draft[c.dataset.list][+c.dataset.i], j = +t.dataset.j;
      q.answers = t.checked ? [...new Set([...q.answers, j])].sort() : q.answers.filter(x => x !== j);
      refreshCard(c); changed();
    };
    ed.onclick = e => {
      const b = e.target.closest('button[data-act]'); if (!b) return;
      const act = b.dataset.act, c = b.closest('.qcard'), list = c ? c.dataset.list : b.dataset.list, i = c ? +c.dataset.i : -1, arr = list ? draft[list] : null;
      let focus = null;
      if (act === 'del') { if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again to delete'; return; } arr.splice(i, 1); }
      else if (act === 'up' && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
      else if (act === 'down' && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
      else if (act === 'addOpt') { if (arr[i].options.length < 4) arr[i].options.push(''); focus = `.qcard[data-list="${list}"][data-i="${i}"] input[data-j="${arr[i].options.length - 1}"][data-f="o"]`; }
      else if (act === 'rmPic') { delete arr[i].image; }
      else if (act === 'rmOpt') { const j = +b.dataset.j, q = arr[i]; q.options.splice(j, 1); q.answers = q.answers.filter(x => x !== j).map(x => (x > j ? x - 1 : x)); }
      else if (act === 'addQ') { if (arr.length >= (list === 'tiebreakers' ? MAX_TB : MAX_Q)) return; arr.push(blank()); focus = `.qcard[data-list="${list}"][data-i="${arr.length - 1}"] .qin`; }
      else if (act === 'sample') { importInto(list, list === 'tiebreakers' ? SAMPLE_TB : SAMPLE); return; }
      else if (act === 'imp') { importInto(list, $('#imp').value); return; }
      else if (act === 'exp') { exportAll(); return; }
      else return;
      changed(); renderEdit(); if (focus) $(focus)?.focus();
    };
  }
  function importInto(list, text) {
    const got = parseText(text), max = list === 'tiebreakers' ? MAX_TB : MAX_Q, room = max - draft[list].length, add = got.slice(0, Math.max(0, room));
    if (!got.length) { const m = $('#impMsg'); if (m) { m.className = 'status bad'; m.textContent = "Couldn't find any questions in that text. Check the format."; } return; }
    draft[list].push(...add.map(toDraft)); changed(); renderEdit();
    const m = $('#impMsg'); if (m) { m.className = 'status ok'; m.textContent = `Added ${plural(add.length, 'question')}${got.length > add.length ? ` — ${got.length - add.length} skipped, the limit is ${max}` : ''}.`; }
  }
  async function exportAll() {
    const t = toText(compact(draft.questions)) + (draft.tiebreakers.length ? '\n\n# Tiebreakers\n\n' + toText(compact(draft.tiebreakers)) : '');
    const m = $('#impMsg');
    try { await navigator.clipboard.writeText(t); m.textContent = 'Copied'; } catch { $('#imp').value = t; $('#imp').select(); m.textContent = 'Select the text above and copy it'; }
  }
}
