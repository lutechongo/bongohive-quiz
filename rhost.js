// Big screen for games made of rounds: the Mentimeter-style rounds and the party games.
// One room: rooms/<code>. The host writes game (what phones show) and reads every answer.
//   resp/<key>/<uid>       answers and votes (key changes per round, per fact, per vote)
//   sub/<rkey>/<uid>       facts and two-truths-and-a-lie entries, written before the guessing
//   notes/<rkey>/<to>/<from>  anonymous thank-you notes
//   secret/<rkey>/<uid>    each phone's imposter word        priv/<rkey>  host-only: who the imposter is, turn order
//   hide/<key>             words or answers the host hid      pts/<uid>    party game points
import { esc, TS, plural, hex, initials } from './core.js';
import { RTYPES, readyRounds, prompt, choices, isChoice, tally, tallyPeople, pct, icon, publicRound, FIRST_STEP, closeEnough, rebusHTML } from './rounds.js';
import { confetti } from './fx.js';
import { applyGame, setScreenPref, themeBtn } from './theme.js';

const LET = 'ABCDEF';
const people = n => `${n} ${n === 1 ? 'person' : 'people'}`;
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const av = (n, cls = '') => `<span class="pav ${cls}">${esc(initials(n))}</span>`;

export function start(api, root, opts = {}) {
  let pushed = '', closing = false, busy = false, deck = null, game = null, players = {}, pts = {}, resp = {}, hidden = {}, sub = {}, notes = {}, secrets = {}, priv = {};
  let respKey = null, rkWatched = null, offs = [], rkOffs = [], renderedFor = '', lastChips = '', qrFor = '', armed = null, autoT = null;
  const $ = s => root.querySelector(s);
  const qrNode = document.createElement('div'); qrNode.className = 'qr';
  const rounds = () => readyRounds(deck?.rounds);
  const title = () => String(deck?.title || '').trim() || 'BH Fun';
  const cur = () => game?.round || null;
  const full = () => rounds()[game?.idx] || null; // with answers and secret words
  const pname = uid => players[uid]?.name || 'Someone';

  root.innerHTML = `<div class="host">${api.demo ? '<div class="banner">Demo mode — this only works in tabs on this computer.</div>' : ''}
    <header class="bar"><img src="logo-white.png" alt="BongoHive" class="logo"><button type="button" class="sm" id="backBtn">← Games</button>
    <span class="pill">Room <b style="letter-spacing:2px">${esc(opts.code || '')}</b></span>
    <div class="bar-r"><span id="conn"></span><span id="thmSlot"></span><button type="button" class="sm" id="fs">Full screen</button></div></header>
    <main class="stage" id="run"></main></div>`;
  $('#fs').onclick = () => { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
  $('#backBtn').onclick = e => (game?.phase === 'round' || game?.phase === 'results') && armed !== e.currentTarget ? twoTap(e.currentTarget, 'Tap again to leave', () => opts.onBack?.()) : opts.onBack?.();
  api.onConnection(ok => { const c = $('#conn'); if (c) c.innerHTML = ok ? '' : '<span class="pill off">Offline — reconnecting</span>'; });
  // Anything the host taps that fails shows here, instead of failing silently.
  let errT = null;
  const failed = e => { console.warn(e); const c = $('#conn'); if (!c) return; c.innerHTML = `<span class="pill off" role="alert">That didn't work${/permission/i.test(e?.message || e?.code || '') ? ': the database rules need updating' : ''}. Try again.</span>`; clearTimeout(errT); errT = setTimeout(() => { c.innerHTML = ''; }, 8000); };
  api.on('deck', v => { deck = v || {}; const sig = title() + '|' + (deck.description || ''); if (pushed !== sig && game && game.phase === 'lobby') { pushed = sig; api.update('game', { title: title(), description: deck.description || '' }).catch(() => {}); } render(); });
  let shownTheme = null;
  const themeEl = opts.themeEl || document.body;
  api.on('game', v => {
    game = v || { phase: 'lobby' };
    const th = game.theme === 'light' ? 'light' : 'dark';
    if (th !== shownTheme) { shownTheme = th; applyGame(th, themeEl); const sl = $('#thmSlot'); if (sl) { sl.innerHTML = themeBtn(th); sl.firstChild.onclick = () => { const n = th === 'light' ? 'dark' : 'light'; if (!opts.preview) setScreenPref(n); api.update('game', { theme: n }); }; } renderedFor = ''; }
    watch(); render();
  });
  api.on('players', v => { players = v || {}; lateImposterWords(); render(); });
  api.on('pts', v => { pts = v || {}; render(); });
  document.addEventListener('keydown', e => {
    if (e.target.closest?.('input,textarea,select') || !(e.key === 'ArrowRight' || e.key === ' ')) return;
    const b = $('#run [data-primary]'); if (b && !b.disabled) { e.preventDefault(); b.click(); }
  });
  setInterval(tick, 200);

  function watch() {
    const live = game?.phase === 'round' || game?.phase === 'results';
    const key = live ? game.key : null, rk = live ? game.rkey : null;
    if (key !== respKey) {
      offs.forEach(f => f?.()); offs = []; respKey = key; resp = {}; hidden = {};
      if (key) offs = [api.on(`resp/${key}`, v => { resp = v || {}; render(); }), api.on(`hide/${key}`, v => { hidden = v || {}; render(); })];
    }
    if (rk !== rkWatched) {
      rkOffs.forEach(f => f?.()); rkOffs = []; rkWatched = rk; sub = {}; notes = {}; secrets = {}; priv = {};
      const t = cur()?.type;
      if (rk && (t === 'who' || t === 'ttl')) rkOffs.push(api.on(`sub/${rk}`, v => { sub = v || {}; render(); }));
      if (rk && t === 'thx') rkOffs.push(api.on(`notes/${rk}`, v => { notes = v || {}; render(); }));
      if (rk && t === 'imp') rkOffs.push(api.on(`secret/${rk}`, v => { secrets = v || {}; lateImposterWords(); render(); }));
      if (rk) rkOffs.push(api.on(`priv/${rk}`, v => { priv = v || {}; lateImposterWords(); render(); }));
    }
  }
  function twoTap(btn, msg, fn) {
    if (armed === btn) { armed = null; return fn(); }
    armed = btn; const was = btn.innerHTML; btn.textContent = msg;
    setTimeout(() => { if (armed === btn) { armed = null; btn.innerHTML = was; } }, 3000);
  }
  const endAt = () => game?.durationMs ? (game.startedAt || 0) + game.durationMs : Infinity;
  const timeLeft = () => Math.max(0, endAt() - api.now());

  /* ---------- views ---------- */
  function render() {
    if (!deck || !game) return;
    const phase = game.phase || 'lobby';
    if (phase === 'lobby') return renderLobby();
    if (phase === 'end') { const sig = 'end' + JSON.stringify(pts); if (renderedFor !== sig) { const first = !renderedFor.startsWith('end'); renderedFor = sig; $('#run').innerHTML = endView(); bind(); if (first && !opts.preview) confetti?.(); } return; }
    const r = cur(); if (!r) return;
    const sig = [phase, game.key, game.step, game.locked, game.showing, JSON.stringify(game.turn || ''), JSON.stringify(game.reveal || ''), JSON.stringify(resp), JSON.stringify(hidden), JSON.stringify(sub), JSON.stringify(notes), Object.keys(secrets).length, Object.keys(players).length, JSON.stringify(pts)].join('|');
    if (sig === renderedFor) return; renderedFor = sig;
    $('#run').innerHTML = roundView(r);
    bind();
    tick();
  }
  function renderLobby() {
    const list = Object.values(players).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0)), n = list.length, rs = rounds(), all = (deck.rounds ? Object.values(deck.rounds) : []).length;
    if (renderedFor !== 'lobby') {
      renderedFor = 'lobby'; lastChips = '';
      $('#run').innerHTML = `<section class="lobby2"><div class="jl"><div><h1 class="jtitle" id="ltitle">Join <em>${esc(title())}</em></h1><p class="lead2" id="ldesc">${esc(deck.description || 'Type your name on your phone and you\'re in.')}</p></div>
        <div class="jrow"><div id="qrslot"></div><div class="join-t"><span class="scan"><svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2M7 12h10"/></svg>Scan with your phone camera</span><span class="muted">No camera? Go to</span><b class="url" id="url"></b><span class="muted">and enter the code</span><b class="rcode">${esc(opts.code || '')}</b></div></div></div>
        <div class="panel players"><div class="ph"><span>Players in</span><b class="count" id="pc">0</b></div><div class="chips" id="chips"></div>
        <div class="pf"><span class="muted" id="qinfo"></span><button type="button" class="gold xl" id="startBtn" data-primary>Start</button></div></div></section>
        <div class="foot"><button type="button" class="sm" id="clearBtn">Clear players</button><span class="muted" style="font-size:14px">Teams can join as one player using the team name · press → or space to move on</span></div>`;
      $('#qrslot').replaceWith(qrNode);
      $('#startBtn').onclick = () => goTo(0).catch(failed);
      $('#clearBtn').onclick = e => twoTap(e.currentTarget, 'Tap again to remove everyone', () => api.update('', { players: null, resp: null, hide: null, sub: null, notes: null, secret: null, priv: null, pts: null }));
    }
    const url = opts.joinUrl || location.href;
    $('#url').textContent = api.demo ? 'Demo: open the join page in a second tab' : (opts.joinLabel || url);
    drawQR(url);
    $('#pc').textContent = n;
    const chips = list.slice(-40).map(p => `<span class="chip">${esc(p.name)}</span>`).join('') + (n > 40 ? `<span class="chip more">+ ${n - 40} more</span>` : '') + (n ? '' : '<span class="muted">Names appear here as people join</span>');
    if (chips !== lastChips) { lastChips = chips; $('#chips').innerHTML = chips; }
    const bad = all - rs.length, needs = 1;   // any game can start with one player, so hosts can test on their own
    $('#qinfo').textContent = !all ? 'This game has no rounds yet. Go back and edit it.' : bad ? `${plural(bad, 'round')} not finished yet. Go back and edit the game.` : plural(rs.length, 'round');
    $('#qinfo').style.color = bad ? 'var(--bad)' : '';
    $('#startBtn').disabled = !rs.length || !!bad || n < needs;
  }
  function drawQR(url) {
    if (qrFor === url) return;
    if (!window.qrcode) { setTimeout(() => drawQR(url), 400); return; }
    try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); qrNode.innerHTML = q.createSvgTag({ cellSize: 8, margin: 0, scalable: true }); } catch { qrNode.textContent = 'QR code unavailable'; }
    qrFor = url;
  }
  const top = (r, right) => `<div class="qtop"><span class="qn">Round ${game.idx + 1} <span class="muted">of ${game.total}</span></span>
    <span class="rtype">${icon(r.type, 20)}${esc(RTYPES[r.type].label)}</span><span style="flex:1"></span>${right}</div>`;
  const nPlayers = () => Object.keys(players).length;
  const answeredPill = (n, of = nPlayers(), verb = 'answered') => `<span class="answered"><b>${n}</b> of ${of} ${verb}</span>`;
  const timerPill = () => game.durationMs && !game.locked && game.phase === 'round' ? `<span class="pill" id="rt" style="font-size:18px;font-family:Ubuntu,sans-serif">–</span>` : (game.locked || game.phase === 'results') && game.durationMs ? '<span class="pill closed">Time\'s up</span>' : '';
  const lastRound = () => game.idx + 1 >= game.total;
  const nextLabel = () => lastRound() ? 'Finish' : 'Next round';
  const foot = (hint, btns) => `<div class="qfoot"><span class="muted">${hint}</span><div class="erow">${btns}</div></div>`;
  const primary = (id, label, dis = false) => `<button type="button" class="gold" id="${id}" data-primary ${dis ? 'disabled' : ''}>${label}</button>`;
  const second = (id, label) => `<button type="button" class="b2" id="${id}">${label}</button>`;

  function roundView(r) {
    const party = { who: whoView, ttl: whoView, imp: impView, bingo: bingoView, mlt: mltView, thx: thxView, rebus: rebusView }[r.type];
    if (party) return party(r);
    const phase = game.phase, t = tally(r, resp, hidden);
    const showing = phase === 'results' || game.showing || r.type === 'cloud' || r.type === 'open';
    const canShow = isChoice(r) || r.type === 'scale' || r.type === 'rank';
    const hint = { cloud: 'Tap a word to hide it', open: 'Tap an answer to hide it', wyr: 'Ask one person from each side why', rank: '1st place earns the most points' }[r.type] || (showing ? '' : 'Results are hidden until you show them');
    return `<section style="display:contents">${top(r, `${timerPill()}${phase === 'results' && !game.durationMs ? '<span class="pill closed">Voting closed</span>' : ''}${answeredPill(t.total)}`)}
      <h1 class="qtext rq">${esc(prompt(r))}</h1>
      <div class="rbody">${body(r, t, showing)}</div>
      ${foot(esc(hint), `${canShow && !showing ? second('showBtn', 'Show results') : ''}${phase === 'round' ? second('closeBtn', 'Close voting') : ''}${primary('nextBtn', nextLabel())}`)}</section>`;
  }
  function body(r, t, showing) {
    if (isChoice(r)) {
      const cs = choices(r), max = Math.max(...t.counts, 0);
      if (r.type === 'wyr' || r.type === 'tot' || r.type === 'hye') {
        return `<div class="split">${cs.map((c, i) => { const p = pct(t.counts[i], t.total), win = showing && t.total && t.counts[i] === max; return `<div class="side ${win ? 'win' : ''}">
          <div class="sh">${hex(LET[i], win ? '' : 'dim')}<span>${esc(c)}</span></div>${showing ? `<div class="sp"><b>${p}%</b><span>${people(t.counts[i])}</span></div>` : ''}</div>`; }).join('')}</div>
          ${showing ? `<div class="sbar"><i style="width:${pct(t.counts[0], t.total) || 50}%"></i></div>` : ''}`;
      }
      return bars(cs.map((c, i) => ({ l: c, n: t.counts[i] })), t.total, showing);
    }
    if (r.type === 'cloud') {
      if (!t.words.length) return '<p class="muted rwait">Words appear here as people send them</p>';
      const max = t.words[0].n, words = t.words.slice(0, 60), order = words.map((w, i) => [w, i]).sort((a, b) => ((a[1] * 7) % 11) - ((b[1] * 7) % 11));
      const col = shownTheme === 'light' ? ['#805200', '#1F1A12', '#1A7A3D', '#003EA8', '#4A4033', '#9A4A00', '#8C1D4B'] : ['var(--gold)', 'var(--ink)', '#8FD4A1', '#76AEFF', 'var(--soft)', '#D7B07A', '#F5A3C3'];
      return `<div class="cloud">${order.map(([w, i]) => `<button type="button" class="cw" data-w="${esc(w.w)}" title="${people(w.n)}" style="font-size:${(1 + (w.n / max) * 3.4).toFixed(2)}em;color:${col[i % col.length]}">${esc(w.w)}</button>`).join('')}</div>`;
    }
    if (r.type === 'open') {
      if (!t.answers.length) return '<p class="muted rwait">Answers appear here as people send them</p>';
      return `<div class="wall">${t.answers.slice(-60).map(a => `<button type="button" class="wa" data-u="${esc(a.uid)}">${esc(a.t)}</button>`).join('')}</div>`;
    }
    if (r.type === 'scale') {
      const max = Math.max(...t.counts, 1);
      return `<div class="scale"><div class="avg">${showing ? `<span class="muted">Room average</span><b>${t.total ? t.avg.toFixed(1) : '–'}</b><span class="muted">out of ${r.max} · ${plural(t.total, 'answer')}</span>` : `<span class="muted">${plural(t.total, 'answer')} so far</span>`}</div>
        <div class="cols">${t.counts.map((c, i) => `<div class="col"><span class="muted">${showing ? c : ''}</span><i style="height:${showing ? Math.max(3, c / max * 100) : 3}%"></i><b>${i + 1}</b></div>`).join('')}</div>
        <div class="ends"><span>${esc(r.lo ? '1 · ' + r.lo : '1')}</span><span>${esc(r.hi ? r.max + ' · ' + r.hi : String(r.max))}</span></div></div>`;
    }
    if (r.type === 'rank') {
      const max = Math.max(...t.items.map(x => x.pts), 1), list = showing ? t.items : r.items.map((t2, i) => ({ i, t: t2, pts: 0, avg: 0 }));
      return `<div class="rank">${list.map((x, k) => `<div class="rk"><b class="rp">${showing ? k + 1 : '·'}</b><div class="rm"><span>${esc(x.t)}</span>${showing ? `<div class="bb"><i class="${k === 0 && x.pts ? 'top' : ''}" style="width:${pct(x.pts, max)}%"></i></div>` : ''}</div>${showing ? `<span class="bn"><b>${x.pts}</b> pts · avg ${x.avg ? x.avg.toFixed(1) : '–'}</span>` : ''}</div>`).join('')}</div>`;
    }
    return '';
  }
  const bars = (rows, total, showing, hl = -1) => {
    const max = Math.max(...rows.map(x => x.n), 0);
    return `<div class="bars">${rows.map((x, i) => `<div class="brow ${i === hl ? 'hl' : ''}"><div class="bt"><span>${x.pre || ''}${esc(x.l)}</span>${showing ? `<span class="bn"><b>${x.n}</b> · ${pct(x.n, total)}%</span>` : ''}</div><div class="bb"><i style="width:${showing ? pct(x.n, Math.max(max, 1)) : 0}%" class="${showing && (hl === -1 ? x.n === max && max : i === hl) ? 'top' : ''}"></i></div></div>`).join('')}</div>`;
  };

  /* ---------- party games ---------- */
  function entries() {
    const r = cur(), ok = r.type === 'who' ? e => e && String(e.t || '').trim() : e => e && [0, 1, 2].every(i => String(e['s' + i] || '').trim()) && [0, 1, 2].includes(e.lie);
    return Object.entries(sub).filter(([uid, e]) => ok(e) && players[uid]);
  }
  function whoView(r) {
    const who = r.type === 'who', step = game.step, turn = game.turn || {};
    if (step === 'collect') {
      const got = entries(), names = got.map(([uid]) => `<span class="chip">${esc(pname(uid))}</span>`).join('');
      return `${top(r, answeredPill(got.length, nPlayers(), 'sent'))}
        <h1 class="qtext rq">${who ? 'Before we start: ' + esc(r.q.charAt(0).toLowerCase() + r.q.slice(1)) : 'Two truths and a lie'}</h1>
        <div class="rbody collect"><p class="lead">${who ? 'Write it on your phone now. The screen shows each fact without a name, and everyone guesses who wrote it.' : 'On your phone, write two true things about yourself and one lie, then mark the lie. Only you can see which it is.'}</p>
        <div class="bigcount"><b>${got.length}</b><span>${who ? 'facts' : 'storytellers'} in</span></div><div class="chips">${names}</div></div>
        ${foot(who ? '2 points for each right guess · the writer gets 1 point for every wrong one' : 'Spot the lie for 2 points · storytellers get 1 point for everyone they fool', primary('goBtn', 'Start guessing', got.length < 1))}`;
    }
    const t = who ? tallyPeople(resp, players) : tally({ type: 'poll', options: ['1', '2', '3'] }, resp), reveal = step === 'reveal', voters = who ? t.total : t.total;
    const lastTurn = turn.i + 1 >= turn.n, nextBtn = primary('nextBtn', lastTurn ? nextLabel() : who ? 'Next fact' : 'Next storyteller');
    if (who) {
      const right = reveal ? t.list.find(x => x.uid === turn.author?.uid)?.n || 0 : 0, rows = t.list.slice(0, 5);
      return `${top(r, `${timerPill()}${answeredPill(voters, Math.max(nPlayers() - 1, 0), 'guessed')}`)}
        <p class="flabel">Fact ${turn.i + 1} of ${turn.n} · Who wrote it?</p>
        <div class="rbody whob"><blockquote class="fact">${esc(turn.t)}</blockquote>
        ${reveal ? `<div class="whor"><div>${rows.length ? `<p class="flabel">Top guesses</p>${bars(rows.map(x => ({ l: x.name, n: x.n, pre: '' })), t.total, true, rows.findIndex(x => x.uid === turn.author?.uid))}` : '<p class="muted">Nobody guessed.</p>'}</div>
          <div class="authc"><span>It was</span><div>${av(turn.author?.name, 'big')}<b>${esc(turn.author?.name)}</b></div><span class="muted">${right ? `${people(right)} got it · +2 each` : 'Nobody got it'}${t.total - right ? ` · ${esc(turn.author?.name)} +${t.total - right}` : ''}</span></div></div>` : ''}</div>
        ${foot(reveal ? '' : 'Phones show everyone who joined. The writer sits this one out.', reveal ? nextBtn : primary('revealBtn', 'Reveal who wrote it'))}`;
    }
    const lie = reveal ? turn.lie : -1;
    return `${top(r, `${timerPill()}${answeredPill(voters, Math.max(nPlayers() - 1, 0), 'voted')}`)}
      <div class="ttlh">${av(turn.name, 'big')}<h1 class="qtext rq" style="font-size:clamp(30px,3.2vw,52px)">${esc(turn.name)}'s two truths and a lie</h1></div>
      <div class="rbody"><div class="stmts">${[0, 1, 2].map(i => `<div class="stmt ${i === lie ? 'lie' : ''}"><div class="sth">${hex(String(i + 1), i === lie ? '' : 'dim')}<span>${esc(turn.s?.[i])}</span>${reveal ? (i === lie ? '<b class="tag">The lie</b>' : '<span class="tag t">True</span>') : ''}</div>
        ${reveal ? `<div class="stb"><div class="bb"><i class="${i === lie ? 'top' : ''}" style="width:${pct(t.counts[i], t.total)}%"></i></div><span>${plural(t.counts[i], 'vote')} · ${pct(t.counts[i], t.total)}%</span></div>` : ''}</div>`).join('')}</div></div>
      ${foot(reveal ? `${t.counts[lie] || 0} of ${t.total} spotted the lie${t.counts[lie] ? ' · +2 each' : ''}` : 'Which one is the lie? Vote on your phone.', reveal ? nextBtn : primary('revealBtn', 'Reveal the lie'))}`;
  }
  function impView(r) {
    const step = game.step, f = full() || {};
    if (step === 'clues') return `${top(r, `<span class="answered"><b>${Object.keys(secrets).length}</b> phones have a word</span>`)}
      <h1 class="qtext rq">Say your clue out loud</h1>
      <div class="rbody"><ol class="rules"><li>${icon('who', 26)}<span>Take turns around the room. Each person <b>says one word out loud</b> that describes the word on their phone.</span></li>
        <li>${icon('imp', 26)}<span>One player has a slightly different word, and doesn't know it. Listen for the clue that doesn't fit.</span></li>
        <li>${icon('check', 26)}<span>When everyone has spoken, open voting. Everyone votes on their phone.</span></li></ol></div>
      ${foot("Don't show your phone to anyone · teams can play as one player", primary('goBtn', 'Open voting'))}`;
    const t = tallyPeople(resp, players);
    if (step === 'vote') return `${top(r, `${timerPill()}${answeredPill(t.total, nPlayers(), 'voted')}`)}
      <h1 class="qtext rq">Who's the imposter?</h1><div class="rbody"><p class="lead">Vote on your phone. You can't vote for yourself.</p></div>
      ${foot('Votes stay hidden until the reveal', primary('revealBtn', 'Reveal the imposter'))}`;
    const rv = game.reveal || {}, rows = t.list.slice(0, 5);
    return `${top(r, answeredPill(t.total, nPlayers(), 'voted'))}
      <div class="rbody impr"><div><h1 class="qtext rq" style="font-size:clamp(28px,3vw,44px)">Who did the room vote for?</h1>${rows.length ? bars(rows.map(x => ({ l: x.name, n: x.n })), t.total, true, rows.findIndex(x => x.uid === rv.imp)) : '<p class="muted">Nobody voted.</p>'}</div>
      <div class="impc"><span class="pink">The imposter was</span><div class="impn">${av(rv.name, 'big')}<b>${esc(rv.name)}</b></div>
        <div class="words"><div><span>Everyone else had</span><b>${esc(rv.word)}</b></div><div><span>${esc(rv.name)} had</span><b class="pink">${esc(rv.odd)}</b></div></div>
        <b class="verdict">${rv.caught ? 'The room caught the imposter! Everyone else +2' : `${esc(rv.name)} fooled the room! +5`}</b></div></div>
      ${foot('', primary('nextBtn', nextLabel()))}`;
  }
  function bingoRows() {
    const r = cur();
    return Object.entries(resp).filter(([uid, a]) => a && players[uid]).map(([uid, a]) => ({ uid, name: pname(uid), n: Object.keys(a.s || {}).length, lt: typeof a.lt === 'number' ? a.lt : null, ft: typeof a.ft === 'number' ? a.ft : null }))
      .sort((a, b) => (a.lt ?? Infinity) - (b.lt ?? Infinity) || b.n - a.n || a.name.localeCompare(b.name)).map(x => ({ ...x, size: r.size }));
  }
  function bingoView(r) {
    const rows = bingoRows(), first = rows.find(x => x.lt != null), done = game.step === 'done';
    const list = rows.slice(0, 12).map((x, i) => `<div class="bgr ${x.lt != null && x === first ? 'win' : ''}">${av(x.name)}<b>${esc(x.name)}</b><span class="bgbar"><i style="width:${pct(x.n, x.size)}%"></i></span><span class="muted">${x.n} of ${x.size}</span>${x.ft != null ? '<span class="tag">Full card</span>' : x.lt != null ? '<span class="tag">Line</span>' : ''}</div>`).join('');
    return `${top(r, answeredPill(rows.length, nPlayers(), 'playing'))}
      <h1 class="qtext rq">Find someone who…</h1>
      <div class="rbody bingob">${first ? `<div class="bingo-win">${icon('bingo', 36)}<div><b>Bingo! ${esc(first.name)}</b><span>First full line · ${first.n} squares</span></div></div>` : '<p class="lead">Walk around and find colleagues who match the squares on your phone. One person per square.</p>'}
        <div class="bgl">${list || '<p class="muted">Cards appear here as people mark squares.</p>'}</div></div>
      ${foot(done ? 'First line +10 · other lines +5 · full card +5' : 'First full line wins. Keep going for a full card.', done ? primary('nextBtn', nextLabel()) : primary('goBtn', 'End bingo'))}`;
  }
  function mltView(r) {
    const t = tallyPeople(resp, players), showing = game.phase === 'results' || game.showing;
    return `${top(r, `${timerPill()}${answeredPill(t.total)}`)}
      <p class="flabel">Who's most likely to…</p><h1 class="qtext rq">${esc(r.q.replace(/^who'?s most likely to\W*/i, ''))}</h1>
      <div class="rbody">${t.list.length ? bars(t.list.slice(0, 6).map(x => ({ l: x.name, n: x.n, pre: av(x.name) + ' ' })), t.total, showing) : '<p class="muted rwait">Votes appear here</p>'}</div>
      ${foot('Keep it kind · it\'s all in good fun', `${!showing ? second('showBtn', 'Show results') : ''}${game.phase === 'round' ? second('closeBtn', 'Close voting') : ''}${primary('nextBtn', nextLabel())}`)}`;
  }
  const noteCount = () => Object.values(notes).reduce((n, to) => n + Object.keys(to || {}).length, 0);
  function thxView(r) {
    const n = noteCount(), read = game.step === 'read';
    return `${top(r, '')}<h1 class="qtext rq">${esc(r.q)}</h1>
      <div class="rbody thxb"><div class="bigcount"><b>${n}</b><span>${n === 1 ? 'thank-you note' : 'thank-you notes'} ${read ? 'delivered' : 'sent'}</span></div>
        <div class="envs">${Array.from({ length: Math.min(Math.max(n, 10), 60) }, (_, i) => `<span class="env ${i < n ? 'on' : ''}">${icon('thx', 22)}</span>`).join('')}</div></div>
      ${foot(read ? 'Everyone can now read their notes on their phone, and download or share them.' : "The screen only counts notes. Nobody sees who they're for, or who wrote them.", read ? primary('nextBtn', nextLabel()) : primary('goBtn', 'End writing time'))}`;
  }
  function rebusRight() {
    const f = full(); if (!f) return [];
    return Object.entries(resp).filter(([uid, a]) => a && players[uid] && closeEnough(a.t, f.answer)).sort((a, b) => (a[1].at || 0) - (b[1].at || 0)).map(([uid, a]) => ({ uid, name: pname(uid), s: Math.max(0, Math.round(((a.at || 0) - game.startedAt) / 1000)) }));
  }
  function rebusView(r) {
    const right = rebusRight(), rv = game.reveal, n = Object.keys(resp).length;
    const all = rounds().filter(x => x.type === 'rebus'), no = all.indexOf(full()) + 1 || 1;
    const ring = game.durationMs && !game.locked && game.phase === 'round' ? `<div class="ring rring" id="ring"><svg viewBox="0 0 150 150" aria-hidden="true"><circle class="tr" cx="75" cy="75" r="66"></circle><circle class="arc" id="arc" cx="75" cy="75" r="66"></circle></svg><div class="ringn"><b id="secs">–</b><span>seconds</span></div></div>` : '';
    return `${top(r, answeredPill(n))}
      <div class="rbody rbs"><div class="rbcol"><p class="flabel">Puzzle ${no} of ${all.length} · What phrase is this?</p>${rebusHTML(r, 'big')}</div>
        <div class="rbcol"><div class="rbhead">${rv ? `<div><p class="flabel">The answer</p><h1 class="qtext rq gold-t">${esc(rv.answer)}</h1></div>` : `<h1 class="qtext rq">${game.locked || game.phase === 'results' ? "Time's up" : 'Type your answer on your phone'}</h1>${ring}`}</div>
          <div class="solv"><p class="flabel gold-t">Got it · ${right.length} of ${n} so far</p>${right.slice(0, 8).map((x, i) => `<div class="sl">${av(x.name)}<b>${esc(x.name)}</b><span class="muted st">${x.s}s${rv ? ` · +${Math.max(5, 10 - i)}` : ''}</span></div>`).join('')}${right.length > 8 ? `<span class="muted">+${right.length - 8} more</span>` : ''}</div></div></div>
      ${foot('Close spellings count · faster right answers score more', rv ? primary('nextBtn', nextLabel()) : `${game.phase === 'round' ? second('closeBtn', 'Close answers') : ''}${primary('revealBtn', 'Reveal the answer')}`)}`;
  }

  function endView() {
    const board = Object.entries(pts).filter(([uid, p]) => p > 0 && players[uid]).map(([uid, p]) => ({ name: pname(uid), p })).sort((a, b) => b.p - a.p).slice(0, 5);
    return `<section class="center" style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;text-align:center">
      <img src="mark-white.png" alt="" style="height:64px"><h1 class="big">That's a wrap!</h1>
      <p class="lead">Thanks for playing <em class="gold-t" style="font-style:normal">${esc(title())}</em>, everyone.</p>
      ${board.length ? `<div class="lboard">${board.map((x, i) => `<div class="lb ${i ? '' : 'first'}"><b class="rp">${i + 1}</b>${av(x.name)}<span>${esc(x.name)}</span><b>${x.p} pts</b></div>`).join('')}</div>` : ''}
      <p class="muted">${plural(game.total, 'round')} · ${plural(nPlayers(), 'player')} · saved to History</p>
      <div class="erow"><button type="button" class="b2" id="againBtn">Play again</button><button type="button" class="gold" id="homeBtn" data-primary>Back to games</button></div></section>`;
  }
  function bind() {
    const on = (id, fn) => $(id)?.addEventListener('click', e => { if (busy) return; busy = true; Promise.resolve().then(() => fn(e)).catch(failed).finally(() => { busy = false; }); });
    on('#nextBtn', next);
    on('#showBtn', () => api.update('game', { showing: true }));
    on('#closeBtn', () => api.update('game', ['rebus'].includes(cur()?.type) ? { phase: 'results', locked: true } : { phase: 'results', showing: true, locked: true }));
    on('#goBtn', step);
    on('#revealBtn', reveal);
    $('#homeBtn')?.addEventListener('click', () => opts.onBack?.());
    $('#againBtn')?.addEventListener('click', e => twoTap(e.currentTarget, 'Tap again to start over', () => api.update('', { resp: null, hide: null, sub: null, notes: null, secret: null, priv: null, pts: null, game: { phase: 'lobby', title: title(), description: deck.description || '', theme: game?.theme || 'dark' } })));
    root.querySelectorAll('.cw').forEach(b => b.onclick = () => api.update(`hide/${game.key}`, { [b.dataset.w.replace(/[.#$\/\[\]]/g, '_')]: true }));
    root.querySelectorAll('.wa').forEach(b => b.onclick = () => api.update(`hide/${game.key}`, { [b.dataset.u]: true }));
  }

  /* ---------- moving through the game ---------- */
  async function goTo(i) {
    clearTimeout(autoT);
    const rs = rounds();
    if (i >= rs.length) return api.update('game', { phase: 'end', round: null, turn: null, reveal: null, endedAt: TS });
    const r = rs[i], now = api.now(), rk = `r${i}t${now}`, first = FIRST_STEP[r.type] || null;
    if (r.type === 'imp') await assignImposter(rk, r);
    await api.set('game', { phase: 'round', idx: i, total: rs.length, rkey: rk, key: rk, round: publicRound(r), step: first, startedAt: now, durationMs: first ? 0 : (r.seconds || 0) * 1000,
      showing: r.type === 'poll' ? r.live === true : false, locked: false, title: title(), description: deck.description || '', theme: game?.theme || 'dark' });
  }
  function next() {
    const r = cur(), turn = game?.turn;
    if ((r?.type === 'who' || r?.type === 'ttl') && game.step === 'reveal' && turn && turn.i + 1 < turn.n) return startTurn(turn.i + 1);
    return goTo((game?.idx ?? -1) + 1);
  }
  async function step() {
    const r = cur(), now = api.now();
    if (r.type === 'who' || r.type === 'ttl') {
      const got = shuffle(entries().map(([uid]) => uid)), order = r.turns ? got.slice(0, r.turns) : got;
      await api.set(`priv/${game.rkey}`, { ...priv, order });
      priv = { ...priv, order };
      return startTurn(0);
    }
    if (r.type === 'imp') return api.update('game', { step: 'vote', key: game.rkey + '_v', startedAt: now, durationMs: (r.seconds || 0) * 1000, locked: false });
    if (r.type === 'thx') return api.update('game', { step: 'read', locked: true });
    if (r.type === 'bingo') {
      await api.update('game', { step: 'done', locked: true });
      const rows = bingoRows(), d = {};
      rows.filter(x => x.lt != null).forEach((x, k) => { d[x.uid] = (k === 0 ? 10 : 5) + (x.ft != null ? 5 : 0); });
      return award(d, game.key);
    }
  }
  async function startTurn(i) {
    const r = cur(), order = priv.order || [], uid = order[i], e = sub[uid]; if (!e) return goTo(game.idx + 1);
    const turn = r.type === 'who' ? { i, n: order.length, t: String(e.t).trim() } : { i, n: order.length, uid, name: pname(uid), s: [0, 1, 2].map(k => String(e['s' + k]).trim()) };
    await api.update('game', { step: 'guess', key: `${game.rkey}_${i}`, turn, reveal: null, startedAt: api.now(), durationMs: (r.seconds || 0) * 1000, locked: false });
  }
  async function reveal() {
    const r = cur(), key = game.key, d = {};
    if (r.type === 'who' || r.type === 'ttl') {
      const author = (priv.order || [])[game.turn.i], e = sub[author] || {};
      const votes = Object.entries(resp).filter(([uid, a]) => a && uid !== author);
      let fooled = 0;
      for (const [uid, a] of votes) { const ok = r.type === 'who' ? a.p === author : a.c === e.lie; if (ok) d[uid] = 2; else fooled++; }
      if (fooled) d[author] = fooled;
      await api.update('game', { step: 'reveal', locked: true, turn: { ...game.turn, ...(r.type === 'who' ? { author: { uid: author, name: pname(author) } } : { lie: e.lie }) } });
      return award(d, key);
    }
    if (r.type === 'imp') {
      const f = full(), imp = priv.imp, t = tallyPeople(resp, players), max = t.list[0]?.n || 0;
      const caught = !!max && t.list.filter(x => x.n === max).some(x => x.uid === imp) && t.list.filter(x => x.n === max).length === 1;
      if (caught) Object.keys(players).forEach(uid => { if (uid !== imp) d[uid] = 2; }); else if (imp) d[imp] = 5;
      await api.update('game', { step: 'reveal', locked: true, reveal: { imp: imp || null, name: pname(imp), word: f.word, odd: f.odd, caught } });
      return award(d, key);
    }
    if (r.type === 'rebus') {
      const right = rebusRight(); right.forEach((x, i) => { d[x.uid] = Math.max(5, 10 - i); });
      await api.update('game', { phase: 'results', locked: true, reveal: { answer: full().answer, right: right.length } });
      return award(d, key);
    }
  }
  async function award(d, tag) {
    if (!Object.keys(d).length) return;
    const done = await api.get(`priv/awarded/${tag}`).catch(() => null); if (done) return;
    const upd = {}; for (const [uid, p] of Object.entries(d)) upd[uid] = (pts[uid] || 0) + p;
    await api.update('pts', upd); await api.set(`priv/awarded/${tag}`, true);
  }
  async function assignImposter(rk, r) {
    const uids = shuffle(Object.keys(players)), imp = uids[0], map = {};
    uids.forEach(uid => { map[uid] = { w: uid === imp ? r.odd : r.word }; });
    priv = { imp }; secrets = map;
    await api.set(`priv/${rk}`, { imp });
    await api.set(`secret/${rk}`, map);
  }
  // Someone who joins after the words were handed out gets the common word.
  let lateBusy = false;
  async function lateImposterWords() {
    if (lateBusy || cur()?.type !== 'imp' || !['clues', 'vote'].includes(game?.step) || !priv.imp) return;
    const f = full(), missing = Object.keys(players).filter(uid => !secrets[uid]); if (!f || !missing.length) return;
    lateBusy = true;
    try { const upd = {}; missing.forEach(uid => { upd[uid] = { w: f.word }; secrets[uid] = upd[uid]; }); await api.update(`secret/${game.rkey}`, upd); } catch {} finally { lateBusy = false; }
  }
  function tick() {
    if (game?.phase !== 'round' || game.locked) return;
    const el = $('#rt'), left = timeLeft();
    if (el) el.textContent = Math.ceil(left / 1000) + 's';
    const arc = $('#arc'), secs = $('#secs');
    if (arc && game.durationMs) { arc.style.strokeDashoffset = (415 * (1 - left / game.durationMs)).toFixed(1); if (secs) secs.textContent = Math.ceil(left / 1000); $('#ring')?.classList.toggle('low', left <= 5000); }
    if (game.durationMs && left <= 0 && !closing) {
      closing = true;
      const multi = ['who', 'ttl', 'imp'].includes(cur()?.type), rebus = cur()?.type === 'rebus';
      api.update('game', multi ? { locked: true } : rebus ? { phase: 'results', locked: true } : { phase: 'results', showing: true, locked: true }).finally(() => { closing = false; });
      // This or that runs itself: after a short look at the split, the next pair comes up.
      const r = cur(), nxt = rounds()[game.idx + 1];
      if (r?.type === 'tot' && nxt?.type === 'tot') { const at = game.key; autoT = setTimeout(() => { if (game?.key === at && game.phase === 'results') Promise.resolve(next()).catch(failed); }, 3500); }
    }
  }
}
