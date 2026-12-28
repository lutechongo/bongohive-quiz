// Phones for games made of rounds and party games. Each person writes only their own answers.
import { esc, TS, plural, hex, initials } from './core.js';
import { applyGame } from './theme.js';
import { RTYPES, prompt, choices, isChoice, icon, rebusHTML, cardOrder, bingoLines, closeEnough } from './rounds.js';

const LET = 'ABCDEF';
const CHECK = '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5 9.5 18 20 6"/></svg>';
const av = n => `<span class="pav">${esc(initials(n))}</span>`;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export function start(api, root, ui = {}) {
  const uid = api.uid;
  let players = null, game = null, pts = {}, mine = null, mySub = null, myWord = null, inbox = null, sig = '', flash = '', online = true, sending = false;
  let mineKey = null, rkey = null, offMine = null, rkOffs = [], draft = {}, search = '', sheet = null, showNotes = false;
  const $ = s => root.querySelector(s);
  const me = () => players?.[uid] || null;
  let saved = '';
  try { saved = localStorage.getItem('bh-quiz-name') || ''; } catch {}
  let failed = false;
  const fail = (e, what) => { if (failed) return; failed = true; ui.showError?.(e, what); };
  api.onError?.(e => fail(e, "Couldn't load the game."));
  const slow = setTimeout(() => { if (players === null) fail({ code: 'timeout/database' }, 'The game is taking too long to connect.'); }, 15000);
  api.on('players', v => { if (failed) return; clearTimeout(slow); players = v || {}; render(); });
  api.on('game', v => { game = v; applyGame(game?.theme === 'light' ? 'light' : 'dark', ui.themeEl || document.body); watch(); render(); });
  api.on('pts', v => { pts = v || {}; render(); });
  api.onConnection(ok => { online = ok; const b = $('#offline'); if (b) b.hidden = ok; });
  setInterval(tick, 250);

  function watch() {
    const live = game?.phase === 'round' || game?.phase === 'results';
    const key = live ? game.key : null, rk = live ? game.rkey : null;
    if (key !== mineKey) {
      offMine?.(); offMine = null; mineKey = key; mine = null; flash = ''; sheet = null;
      draft = {};
      if (key) offMine = api.on(`resp/${key}/${uid}`, v => { mine = v; render(); });
    }
    if (rk !== rkey) {
      rkOffs.forEach(f => f?.()); rkOffs = []; rkey = rk; mySub = myWord = inbox = null; draft = {}; search = '';
      const t = game?.round?.type;
      if (rk && (t === 'who' || t === 'ttl')) rkOffs.push(api.on(`sub/${rk}/${uid}`, v => { mySub = v; render(); }));
      if (rk && t === 'imp') rkOffs.push(api.on(`secret/${rk}/${uid}`, v => { myWord = v?.w || null; render(); }));
      if (rk && t === 'thx') rkOffs.push(api.on(`notes/${rk}/${uid}`, v => { inbox = v || {}; saveNotes(); render(); }));
    }
  }
  const title = () => String(game?.title || '').trim() || 'BH Fun';
  const r = () => game?.round || null;
  const endAt = () => game?.durationMs ? (game.startedAt || 0) + game.durationMs : Infinity;
  const isOpen = () => game?.phase === 'round' && !game.locked && api.now() < endAt();
  const pname = u => players?.[u]?.name || 'Someone';

  function render() {
    if (players === null || failed) return;
    document.title = title();
    const phase = !me() ? 'join' : (game?.phase || 'lobby');
    const s = [phase, title(), game?.description, game?.key, game?.step, game?.locked, isOpen(), JSON.stringify(game?.turn || ''), JSON.stringify(game?.reveal || ''), JSON.stringify(mine), JSON.stringify(mySub), myWord, JSON.stringify(inbox),
      flash, sending, Object.keys(players).length, me()?.name, JSON.stringify(draft), search, sheet, showNotes, pts[uid]].join('|');
    if (s === sig) return; sig = s;
    const focus = document.activeElement?.id, caret = document.activeElement?.selectionStart, scroll = window.scrollY;
    root.innerHTML = `${api.demo ? '<div class="banner">Demo mode — works only in tabs on this computer.</div>' : ''}<div class="offline" id="offline" ${online ? 'hidden' : ''}>Reconnecting…</div><div class="phone">${screen(phase)}</div>`;
    bind(phase);
    if (focus) { const el = $('#' + focus); if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(caret, caret); } catch {} } }
    window.scrollTo(0, scroll);
    tick();
  }
  const logo = (h = 30) => `<img src="logo-white.png" alt="BongoHive" class="logo" style="height:${h}px">`;
  const head = () => `<div class="p-top"><span style="font-family:Ubuntu,sans-serif;font-size:17px;font-weight:500">Round ${game.idx + 1} <span class="muted">of ${game.total}</span></span>
    ${game.durationMs && isOpen() ? '<span class="timer" id="pt">–</span>' : `<span class="rtype sm">${icon(r().type, 16)}${esc(RTYPES[r().type].label)}</span>`}</div>`;
  const foot = () => `<div class="p-foot"><span>${esc(me().name)}${pts[uid] ? ` · <b class="gold-t">${pts[uid]} pts</b>` : ''}</span><span class="muted">Room ${esc(String(api.prefix || '').split('/').pop())}</span></div>`;
  const err = () => flash ? `<p class="err" role="alert">${esc(flash)}</p>` : '';
  const big = (ok, h, p = 'Look at the big screen.') => `<div class="center"><div class="bighex ${ok ? 'g' : ''}" ${ok ? '' : 'style="background:#2A2720"'}>${ok ? CHECK : `<span style="font:700 40px Ubuntu,sans-serif;color:var(--soft)">${ok === null ? '…' : '✕'}</span>`}</div>
    <h1 class="p-h" style="font-size:30px">${h}</h1><p class="muted" style="margin:0">${p}</p></div>`;
  const closed = msg => `${head()}<h1 class="p-q">${esc(prompt(r()))}</h1>${big(true, msg)}${foot()}`;
  // A list of people to tap. Search shows when there are many.
  function picker(sel, exclude = []) {
    const list = Object.entries(players).filter(([u]) => !exclude.includes(u)).map(([u, p]) => ({ u, n: p.name })).sort((a, b) => a.n.localeCompare(b.n));
    const q = search.trim().toLowerCase(), shown = q ? list.filter(x => x.n.toLowerCase().includes(q)) : list;
    return `${list.length > 8 ? `<input id="psearch" type="search" placeholder="Search names" value="${esc(search)}" autocomplete="off" style="height:48px">` : ''}
      <div class="p-opts plist">${shown.map(x => `<button type="button" class="p-opt pp ${sel === x.u ? 'sel' : ''}" data-p="${esc(x.u)}" aria-pressed="${sel === x.u}">${av(x.n)}<span>${esc(x.n)}</span></button>`).join('') || '<p class="muted">No names match.</p>'}</div>`;
  }

  function screen(phase) {
    if (phase === 'join') return `${logo()}<div style="margin-top:8vh;display:flex;flex-direction:column;gap:12px"><h1 class="p-h" style="${title().length > 18 ? 'font-size:34px' : ''}">Welcome to<br><span class="gold-t">${esc(title())}</span></h1>
      <p style="margin:0;font-size:17px;color:var(--soft)">${esc(game?.description || 'Play on your phone and watch the big screen.')}</p></div>
      <form id="joinF" style="display:flex;flex-direction:column;gap:12px"><label for="pname" style="font-weight:500">Your name, or your team's name</label>
      <input id="pname" maxlength="24" autocomplete="given-name" value="${esc(saved)}" style="height:56px;font-size:20px" required>
      <span class="muted" style="font-size:13px">This is what shows on the big screen</span>
      <button class="gold" type="submit" style="height:60px;font-size:20px;margin-top:8px">Join</button><p class="err" id="jerr" role="alert">${esc(flash)}</p></form>
      <div class="p-note" style="margin-top:auto"><img src="mark-white.png" alt="" style="height:26px">No sign-in needed. Keep this page open — each round appears here.</div>`;
    if (phase === 'lobby') return `${logo()}<div class="center"><div class="bighex g">${CHECK}</div><h1 class="p-h" style="font-size:36px">You're in, <span class="gold-t">${esc(me().name)}</span></h1>
      <p style="margin:0;color:var(--soft)">Watch the big screen. The first round appears here when the host starts.</p>
      <p class="muted" style="margin:0">${plural(Object.keys(players).length, 'player')} joined</p></div>
      <button type="button" id="rename" class="sm" style="align-self:center">Not ${esc(me().name)}? Change name</button>`;
    if (phase === 'end') return endScreen();
    const q = r(); if (!q) return screen('lobby');
    const party = { who: whoScreen, ttl: ttlScreen, imp: impScreen, bingo: bingoScreen, mlt: mltScreen, thx: thxScreen, rebus: rebusScreen }[q.type];
    if (party) return party(q);
    if (!isOpen()) return closed(mine ? 'Your answer is in' : game.durationMs ? "Time's up" : 'This round is closed');
    if (isChoice(q)) {
      const cs = choices(q), two = q.type !== 'poll';
      return `${head()}<h1 class="p-q">${esc(prompt(q))}</h1>
        <div class="p-opts ${two ? 'two' : ''}">${cs.map((c, i) => `<button type="button" class="p-opt ${mine?.c === i ? 'sel' : ''}" data-c="${i}" aria-pressed="${mine?.c === i}">${hex(LET[i], mine?.c === i ? '' : 'dim')}<span>${esc(c)}</span></button>`).join('')}</div>
        <p class="muted" style="margin:0;text-align:center">${mine ? 'Saved. Tap another one to change your mind.' : 'Tap to choose.'}</p>${err()}${foot()}`;
    }
    if (q.type === 'cloud') {
      const sent = Array.isArray(mine?.w) ? mine.w : [], left = q.words - sent.length;
      return `${head()}<h1 class="p-q">${esc(prompt(q))}</h1>
        ${left > 0 ? `<form id="wF" style="display:flex;flex-direction:column;gap:10px"><label for="w" class="muted">${q.words > 1 ? `Send up to ${q.words} words, one at a time` : 'Send one word'}</label>
        <input id="w" maxlength="25" autocomplete="off" autocapitalize="off" value="${esc(draft.word || '')}" style="height:56px;font-size:20px" required>
        <button class="gold" type="submit" style="height:56px;font-size:18px" ${sending ? 'disabled' : ''}>Send word</button></form>` : '<p class="muted" style="margin:0">All your words are in. Watch them grow on the big screen.</p>'}
        ${sent.length ? `<p class="muted" style="margin:6px 0 0">You sent · ${sent.length} of ${q.words}</p><div class="sent">${sent.map((w, i) => `<button type="button" class="chip" data-rm="${i}" aria-label="Remove ${esc(w)}">${esc(w)} ✕</button>`).join('')}</div>` : ''}${err()}${foot()}`;
    }
    if (q.type === 'open') {
      const text = draft.text ?? mine?.t ?? '';
      return `${head()}<h1 class="p-q">${esc(prompt(q))}</h1>
        <form id="tF" style="display:flex;flex-direction:column;gap:8px"><label for="t" class="muted">${mine ? 'Your answer is on the wall. You can change it.' : 'Your name is not shown with your answer.'}</label>
        <textarea id="t" maxlength="${q.maxLen}" rows="5" style="font-size:18px;padding:14px">${esc(text)}</textarea>
        <span class="muted" style="font-size:13px;align-self:flex-end" id="tl">${text.length} of ${q.maxLen}</span>
        <button class="gold" type="submit" style="height:56px;font-size:18px" ${sending ? 'disabled' : ''}>${mine ? 'Update answer' : 'Send answer'}</button></form>${err()}${foot()}`;
    }
    if (q.type === 'scale') {
      const v = draft.v ?? mine?.v ?? null;
      return `${head()}<h1 class="p-q">${esc(prompt(q))}</h1>
        <div class="ends"><span>${esc(q.lo ? '1 · ' + q.lo : '1')}</span><span>${esc(q.hi ? q.hi + ' · ' + q.max : String(q.max))}</span></div>
        <div class="nums">${Array.from({ length: q.max }, (_, i) => `<button type="button" class="num ${v === i + 1 ? 'sel' : ''}" data-v="${i + 1}" aria-pressed="${v === i + 1}">${i + 1}</button>`).join('')}</div>
        <button class="gold" type="button" id="sBtn" style="height:56px;font-size:18px" ${v == null || sending || v === mine?.v ? 'disabled' : ''}>${mine ? (v === mine.v ? 'Sent' : 'Change to ' + v) : 'Send'}</button>${err()}${foot()}`;
    }
    if (q.type === 'rank') {
      const ord = draft.order?.length ? draft.order : (Array.isArray(mine?.o) ? mine.o : []), fullR = ord.length === q.items.length;
      return `${head()}<h1 class="p-q">${esc(prompt(q))}</h1><p class="muted" style="margin:0">Tap them in order, favourite first. Tap again to undo.</p>
        <div class="p-opts">${q.items.map((t, i) => { const p = ord.indexOf(i); return `<button type="button" class="p-opt ${p >= 0 ? 'sel' : ''}" data-i="${i}"><span class="rkn ${p >= 0 ? 'on' : ''}">${p >= 0 ? p + 1 : ''}</span><span>${esc(t)}</span></button>`; }).join('')}</div>
        <div style="display:flex;justify-content:space-between;color:var(--soft)"><span>${ord.length} of ${q.items.length} placed</span><button type="button" class="sm" id="rReset">Start again</button></div>
        <button class="gold" type="button" id="rBtn" style="height:56px;font-size:18px" ${!fullR || sending || (!draft.order?.length && mine) ? 'disabled' : ''}>${mine && !draft.order?.length ? 'Ranking sent' : 'Send my ranking'}</button>${err()}${foot()}`;
    }
    return screen('lobby');
  }

  /* ---------- party games ---------- */
  function whoScreen(q) {
    const st = game.step, turn = game.turn || {};
    if (st === 'collect') {
      const text = draft.text ?? mySub?.t ?? '';
      return `${head()}<h1 class="p-q">Before we start: ${esc(q.q.charAt(0).toLowerCase() + q.q.slice(1))}</h1>
        <p class="muted" style="margin:0">Something most colleagues don't know. Keep it work-friendly.</p>
        <form id="subF" style="display:flex;flex-direction:column;gap:8px"><textarea id="t" maxlength="160" rows="4" style="font-size:18px;padding:14px" placeholder="e.g. I can cook nshima for 50 people.">${esc(text)}</textarea>
        <button class="gold" type="submit" style="height:56px;font-size:18px" ${sending || !text.trim() || text.trim() === mySub?.t ? 'disabled' : ''}>${mySub ? 'Update my fact' : 'Send my fact'}</button></form>
        <p class="muted" style="margin:0;font-size:14px">${mySub ? '✓ Your fact is in. You can change it until the guessing starts.' : "The screen shows your fact without your name. You're revealed only after everyone guesses."}</p>${err()}${foot()}`;
    }
    const mineFact = mySub && String(mySub.t).trim() === turn.t;
    const h = `${head()}<p class="muted" style="margin:0">Fact ${turn.i + 1} of ${turn.n}</p><blockquote class="pfact">${esc(turn.t)}</blockquote>`;
    if (st === 'reveal') {
      const a = turn.author || {}, isMe = a.uid === uid, right = mine?.p === a.uid;
      return `${h}${isMe ? big(true, 'That was you!', 'You get a point for everyone you fooled.') : big(right, `It was ${esc(a.name)}`, right ? 'You got it! +2 points' : mine ? `You guessed ${esc(pname(mine.p))}.` : "You didn't guess this one.")}${foot()}`;
    }
    if (mineFact) return `${h}${big(true, "That's your fact!", 'Keep a straight face while everyone guesses.')}${foot()}`;
    if (!isOpen()) return `${h}${big(!!mine, mine ? 'Guess locked in' : "Time's up")}${foot()}`;
    return `${h}<h1 class="p-q">Who wrote it?</h1>${picker(mine?.p, [uid])}${err()}${foot()}`;
  }
  function ttlScreen(q) {
    const st = game.step, turn = game.turn || {};
    if (st === 'collect') {
      const f = i => draft['f' + i] ?? mySub?.['s' + i] ?? '', lie = draft.lie ?? mySub?.lie ?? null, ok = [0, 1, 2].every(i => f(i).trim()) && lie != null;
      return `${head()}<h1 class="p-q">Your two truths and a lie</h1><p class="muted" style="margin:0">Write two true things and one lie, then mark the lie. Only you see which it is.</p>
        <form id="ttlF" class="ttlf">${[0, 1, 2].map(i => `<div class="tst ${lie === i ? 'lie' : ''}"><textarea id="f${i}" maxlength="120" rows="2" placeholder="Statement ${i + 1}">${esc(f(i))}</textarea>
          <button type="button" class="liebtn" data-lie="${i}" aria-pressed="${lie === i}"><span class="radio"></span>${lie === i ? 'This one is the lie' : 'Mark as the lie'}</button></div>`).join('')}
        <button class="gold" type="submit" style="height:56px;font-size:18px" ${!ok || sending ? 'disabled' : ''}>${mySub ? 'Update' : 'Ready, show the room'}</button></form>
        ${mySub ? '<p class="muted" style="margin:0;font-size:14px">✓ Yours is in. You can change it until the guessing starts.</p>' : ''}${err()}${foot()}`;
    }
    const isMe = turn.uid === uid;
    const h = `${head()}<div style="display:flex;align-items:center;gap:12px">${av(turn.name)}<b style="font:700 20px Ubuntu,sans-serif">${isMe ? 'Your statements' : `${esc(turn.name)}'s statements`}</b></div>`;
    if (st === 'reveal') {
      const right = mine?.c === turn.lie;
      return `${h}<div class="p-opts">${[0, 1, 2].map(i => `<div class="p-opt ${i === turn.lie ? 'sel' : ''}">${hex(String(i + 1), i === turn.lie ? '' : 'dim')}<span>${esc(turn.s[i])}</span></div>`).join('')}</div>
        <p style="margin:0;text-align:center;font:700 20px Ubuntu,sans-serif" class="${isMe || right ? 'gold-t' : ''}">${isMe ? 'Your turn is done! +1 for everyone you fooled' : right ? 'You spotted the lie! +2' : mine ? 'Fooled you!' : 'You didn\'t vote this time.'}</p>${foot()}`;
    }
    if (isMe) return `${h}${big(true, 'Your turn in the spotlight', 'Everyone is voting on which one is your lie. Keep a straight face!')}${foot()}`;
    if (!isOpen()) return `${h}${big(!!mine, mine ? 'Vote locked in' : "Time's up")}${foot()}`;
    return `${h}<h1 class="p-q">Which one is the lie?</h1><div class="p-opts">${[0, 1, 2].map(i => `<button type="button" class="p-opt ${mine?.c === i ? 'sel' : ''}" data-c="${i}" style="min-height:84px">${hex(String(i + 1), mine?.c === i ? '' : 'dim')}<span style="font-size:18px">${esc(turn.s[i])}</span></button>`).join('')}</div>
      <p class="muted" style="margin:0;text-align:center">${mine ? 'Saved. Tap another to change your mind.' : 'Tap the one you think is the lie.'}</p>${err()}${foot()}`;
  }
  function impScreen() {
    const st = game.step, rv = game.reveal || {};
    if (st === 'reveal') {
      const isImp = rv.imp === uid;
      return `${head()}<p class="muted" style="margin:0">The imposter was</p><h1 class="p-h" style="font-size:36px">${isImp ? 'You!' : esc(rv.name)}</h1>
        <div class="pwords"><div><span>Everyone else had</span><b>${esc(rv.word)}</b></div><div><span>${isImp ? 'You' : esc(rv.name)} had</span><b class="pink">${esc(rv.odd)}</b></div></div>
        <p style="margin:0;font:700 20px Ubuntu,sans-serif" class="gold-t">${rv.caught ? (isImp ? 'The room caught you!' : 'The room caught the imposter! +2') : (isImp ? 'You fooled the room! +5' : 'The imposter fooled the room.')}</p>${foot()}`;
    }
    const word = `<div class="pword"><span>Your word</span><b>${myWord ? esc(myWord) : '…'}</b><span>Don't show your screen to anyone</span></div>`;
    if (st === 'clues') return `${head()}${word}
      <ol class="prules"><li>${icon('who', 22)}<span>Take turns around the room. When it's your turn, <b>say one word out loud</b> that describes your word.</span></li>
      <li>${icon('imp', 22)}<span>One player has a different word, and doesn't know it. Listen for the clue that doesn't fit.</span></li>
      <li>${icon('check', 22)}<span>When everyone has spoken, voting opens on this phone.</span></li></ol>${foot()}`;
    if (!isOpen()) return `${head()}${big(!!mine, mine ? 'Vote locked in' : "Time's up")}${foot()}`;
    return `${head()}<div class="pword sm"><span>Your word</span><b>${myWord ? esc(myWord) : '…'}</b></div><h1 class="p-q">Who's the imposter?</h1>
      <p class="muted" style="margin:0">Pick the person whose clue didn't fit. You can't vote for yourself.</p>${picker(mine?.p, [uid])}${err()}${foot()}`;
  }
  function bingoMarks() { return (mine?.s && typeof mine.s === 'object') ? mine.s : {}; }
  function bingoScreen(q) {
    const order = cardOrder(uid, q.size), marks = bingoMarks(), lines = bingoLines(order, marks), n = Math.round(Math.sqrt(q.size)), done = game.step === 'done' || !isOpen();
    const lineCells = new Set(lines.flat()), count = Object.keys(marks).length;
    const grid = `<div class="bgrid" style="grid-template-columns:repeat(${n},1fr)">${order.map((sq, p) => `<button type="button" class="bc ${marks[sq] ? 'on' : ''} ${lineCells.has(p) ? 'ln' : ''}" data-sq="${sq}" ${done ? 'disabled' : ''}><span>${esc(q.squares[sq])}</span>${marks[sq] ? `<b>${esc(marks[sq])}</b>` : ''}</button>`).join('')}</div>`;
    const names = Object.values(players).map(p => p.name).filter(x => x !== me().name);
    const sh = sheet != null ? `<div class="sheet" role="dialog" aria-label="Mark a square"><p class="muted" style="margin:0">Find someone who…</p><b style="font:700 20px Ubuntu,sans-serif">${esc(q.squares[sheet])}</b>
      <form id="bgF" style="display:flex;flex-direction:column;gap:10px"><label for="bname">Who matches?</label><input id="bname" list="bnames" maxlength="24" autocomplete="off" value="${esc(draft.bname ?? marks[sheet] ?? '')}" style="height:52px" required>
      <datalist id="bnames">${names.map(x => `<option value="${esc(x)}">`).join('')}</datalist><span class="muted" style="font-size:13px">Names come from people in this game. You can also type anyone's name.</span>
      <div class="erow"><button type="button" class="sm" id="bgX">Cancel</button>${marks[sheet] ? '<button type="button" class="sm danger" id="bgClear">Clear square</button>' : ''}<button class="gold" type="submit" style="flex:1">Mark the square</button></div></form></div>` : '';
    return `${head()}<div style="display:flex;justify-content:space-between;align-items:baseline"><h1 class="p-q">Find someone who…</h1><span class="muted">${count} of ${q.size}</span></div>
      ${mine?.ft ? '<p class="bingo-msg">Full card! Amazing.</p>' : lines.length ? '<p class="bingo-msg">Bingo! You have a full line. Keep going for a full card.</p>' : `<p class="muted" style="margin:0">${done ? 'Bingo has ended.' : 'Tap a square when you find someone who matches. One person per square.'}</p>`}
      ${grid}${sh}${err()}${foot()}`;
  }
  function mltScreen(q) {
    const h = `${head()}<p class="muted" style="margin:0">Who's most likely to…</p><h1 class="p-q">${esc(q.q.replace(/^who'?s most likely to\W*/i, ''))}</h1>`;
    if (!isOpen()) return `${h}${big(!!mine, mine ? `You voted for ${esc(pname(mine.p))}` : "Time's up")}${foot()}`;
    return `${h}${picker(mine?.p)}<p class="muted" style="margin:0;text-align:center">${mine ? 'Saved. Tap another name to change your vote.' : 'Tap a name.'}</p>${err()}${foot()}`;
  }
  const sentKey = () => `bh-thx-${api.prefix}-${game.rkey}`;
  function thxScreen(q) {
    if (game.step === 'read') {
      const list = Object.values(inbox || {}).filter(x => x && x.t);
      if (showNotes || list.length) return notesView(list.map(x => x.t));
      return `${head()}${big(null, inbox === null ? 'Opening your notes…' : 'No notes this time', inbox === null ? '' : 'Thank you for making someone else\'s day.')}${foot()}`;
    }
    const sent = load(sentKey(), []), left = q.max - sent.length, to = draft.to || null, text = draft.text ?? '';
    if (left <= 0) return `${head()}${big(true, 'All your notes are sent', `You thanked ${sent.map(u => esc(pname(u))).join(', ')}. Your notes appear on their phones at the end.`)}${foot()}`;
    return `${head()}<h1 class="p-q">${esc(q.q)}</h1><p class="muted" style="margin:0">Your name is never shown. ${left} of ${q.max} notes left.</p>
      ${to ? `<div class="toline">${av(pname(to))}<b>To ${esc(pname(to))}</b><button type="button" class="sm" id="toX">Change</button></div>
        <form id="thxF" style="display:flex;flex-direction:column;gap:8px"><textarea id="t" maxlength="200" rows="5" style="font-size:18px;padding:14px" placeholder="e.g. Thank you for staying late to help me fix the client demo.">${esc(text)}</textarea>
        <span class="muted" style="font-size:13px;align-self:flex-end" id="tl">${text.length} of 200</span>
        <button class="gold" type="submit" style="height:56px;font-size:18px" ${sending || !text.trim() ? 'disabled' : ''}>Send anonymously</button></form>`
      : `<b>Who do you want to thank?</b>${picker(null, [uid, ...sent])}`}
      ${sent.length ? `<p class="muted" style="margin:0;font-size:14px">✓ Sent to ${sent.map(u => esc(pname(u))).join(', ')}</p>` : ''}${err()}${foot()}`;
  }
  function notesView(list) {
    return `${game?.phase === 'round' ? head() : logo(28)}<div class="toline" style="margin-top:8px"><span class="pav big pink">${icon('thx', 26)}</span><h1 class="p-h" style="font-size:30px">You got ${plural(list.length, 'note')}</h1></div>
      <p class="muted" style="margin:0">Only you can see these. They stay on this phone after the game ends.</p>
      <div class="notes">${list.map((t, i) => `<div class="note" style="transform:rotate(${[-1, 1, -.5, .6][i % 4]}deg)">${esc(t)}</div>`).join('')}</div>
      <div class="erow" style="margin-top:auto"><button type="button" class="gold" id="dlBtn" style="flex:1">${icon('dl', 18)} Download</button><button type="button" id="shBtn" style="flex:1">${icon('share', 18)} Share</button></div>
      <p class="muted" style="margin:0;font-size:13px">Download saves your notes as one picture. Share sends it to WhatsApp, LinkedIn or email.</p>${game?.phase === 'end' ? '<button type="button" class="sm" id="nBack">Back</button>' : ''}`;
  }
  function rebusScreen(q) {
    const rv = game.reveal, text = draft.text ?? mine?.t ?? '';
    const h = `${head()}${rebusHTML(q, 'sm')}`;
    if (rv) { const ok = closeEnough(mine?.t, rv.answer); return `${h}${big(ok, ok ? 'You got it!' : `It was “${esc(rv.answer)}”`, ok ? 'Faster right answers score more. Check the big screen.' : mine ? `You said “${esc(mine.t)}”.` : "You didn't answer this one.")}${foot()}`; }
    if (!isOpen()) return `${h}${big(!!mine, mine ? 'Answer locked in' : "Time's up", 'The answer is revealed on the big screen.')}${foot()}`;
    return `${h}<h1 class="p-q">What phrase is this?</h1>
      <form id="tF" style="display:flex;flex-direction:column;gap:8px"><label for="t" style="font-weight:500">Your answer</label><input id="t" maxlength="60" autocomplete="off" value="${esc(text)}" style="height:56px;font-size:20px">
      <span class="muted" style="font-size:13px">Close spellings count. You can change it until time runs out.</span>
      <button class="gold" type="submit" style="height:56px;font-size:18px" ${sending || !text.trim() || text === mine?.t ? 'disabled' : ''}>${mine ? (text === mine.t ? 'Answer sent' : 'Change answer') : 'Send answer'}</button></form>${err()}${foot()}`;
  }
  function endScreen() {
    const mineNotes = load('bh-my-notes', []).filter(n => n.room === api.prefix && n.uid === uid);
    if (showNotes && mineNotes.length) return notesView(mineNotes.map(n => n.t));
    return `${logo(28)}<div class="center"><div class="bighex g">${CHECK}</div><h1 class="p-h" style="font-size:34px">That's a wrap!</h1>
      <p style="margin:0;font-size:18px">Thanks for playing, ${esc(me().name)}.</p>${pts[uid] ? `<p style="margin:0;font:700 22px Ubuntu,sans-serif" class="gold-t">You scored ${pts[uid]} points</p>` : ''}
      ${mineNotes.length ? `<button type="button" class="gold" id="seeNotes">Read your ${plural(mineNotes.length, 'thank-you note')}</button>` : ''}</div><p class="wait">You can close this page.</p>`;
  }
  function saveNotes() {
    const got = Object.values(inbox || {}).filter(x => x && x.t); if (!got.length) return;
    const all = load('bh-my-notes', []), have = new Set(all.map(n => n.room + n.uid + n.t));
    got.forEach(x => { if (!have.has(api.prefix + uid + x.t)) all.push({ room: api.prefix, uid, t: x.t, title: title(), at: Date.now() }); });
    keep('bh-my-notes', all.slice(-100));
  }
  async function notesImage(list) {
    const W = 1080, pad = 70, cv = document.createElement('canvas'), g = cv.getContext('2d');
    const wrap = (t, w, font) => { g.font = font; const out = []; let line = ''; for (const word of String(t).split(/\s+/)) { const tryL = line ? line + ' ' + word : word; if (g.measureText(tryL).width > w && line) { out.push(line); line = word; } else line = tryL; } if (line) out.push(line); return out; };
    const font = '500 38px Ubuntu, Roboto, sans-serif', blocks = list.map(t => wrap(t, W - pad * 2 - 80, font));
    const H = 330 + blocks.reduce((h, b) => h + b.length * 52 + 90, 0) + 120;
    cv.width = W; cv.height = H;
    g.fillStyle = '#0E0E0E'; g.fillRect(0, 0, W, H);
    const logo = await new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = 'logo-white.png'; });
    if (logo) g.drawImage(logo, pad, 60, 220, 220 * logo.naturalHeight / logo.naturalWidth);
    g.fillStyle = '#F2B705'; g.font = '700 64px Ubuntu, Roboto, sans-serif'; g.fillText('Thank you, ' + me().name, pad, 210);
    g.fillStyle = '#CFC9B8'; g.font = '400 32px Roboto, sans-serif'; g.fillText(`${plural(list.length, 'anonymous note')} · ${title()}`, pad, 262);
    let y = 320;
    blocks.forEach(b => {
      const h = b.length * 52 + 60;
      g.fillStyle = '#F5F2EA'; g.beginPath(); g.roundRect ? g.roundRect(pad, y, W - pad * 2, h, 28) : g.rect(pad, y, W - pad * 2, h); g.fill();
      g.fillStyle = '#1F1A12'; g.font = font; b.forEach((l, i) => g.fillText(l, pad + 40, y + 70 + i * 52));
      y += h + 30;
    });
    g.fillStyle = '#9C968A'; g.font = '400 26px Roboto, sans-serif'; g.fillText('BH Fun · BongoHive', pad, H - 50);
    return new Promise(ok => cv.toBlob(ok, 'image/png'));
  }
  async function downloadNotes(list, share) {
    try {
      const blob = await notesImage(list), file = new File([blob], 'thank-you-notes.png', { type: 'image/png' });
      if (share && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'My thank-you notes' }); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'thank-you-notes.png'; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      if (share) { flash = "Sharing isn't available on this device, so the picture was downloaded instead."; sig = ''; render(); }
    } catch (e) { if (e?.name !== 'AbortError') { flash = "Couldn't make the picture."; sig = ''; render(); } }
  }

  async function send(path, val, after) {
    if (sending) return;
    sending = true; flash = ''; render();
    try { navigator.vibrate?.(25); } catch {}
    try { await api.set(path, { ...val, at: TS }); after?.(); }
    catch { flash = isOpen() || ['collect', 'write'].includes(game?.step) ? "Couldn't send. Check your connection and try again." : 'Too late — this round has closed.'; }
    sending = false; render();
  }
  const answer = val => send(`resp/${game.key}/${uid}`, val);
  function bind(phase) {
    if (phase === 'join') $('#joinF').onsubmit = async e => {
      e.preventDefault();
      const name = $('#pname').value.trim().replace(/\s+/g, ' ').slice(0, 24);
      if (!name) { $('#jerr').textContent = 'Type your name first.'; return; }
      try { localStorage.setItem('bh-quiz-name', name); } catch {}
      saved = name; flash = '';
      try { await api.set('players/' + uid, { name, joinedAt: TS }); } catch { flash = "Couldn't join. Check your connection and try again."; sig = ''; render(); }
    };
    if (phase === 'lobby') $('#rename').onclick = () => api.remove('players/' + uid);
    $('#seeNotes')?.addEventListener('click', () => { showNotes = true; render(); });
    $('#nBack')?.addEventListener('click', () => { showNotes = false; render(); });
    const notesList = () => phase === 'end' ? load('bh-my-notes', []).filter(n => n.room === api.prefix && n.uid === uid).map(n => n.t) : Object.values(inbox || {}).filter(x => x && x.t).map(x => x.t);
    $('#dlBtn')?.addEventListener('click', () => downloadNotes(notesList(), false));
    $('#shBtn')?.addEventListener('click', () => downloadNotes(notesList(), true));
    if ((phase !== 'round' && phase !== 'results') || !r()) return;
    const q = r();
    // shared inputs
    const ps = $('#psearch'); if (ps) ps.oninput = () => { search = ps.value; render(); };
    const t = $('#t'); if (t) t.oninput = () => { draft.text = t.value; const tl = $('#tl'); if (tl) tl.textContent = `${t.value.length} of ${t.maxLength}`; const b = t.form?.querySelector('[type=submit]'); if (b) b.disabled = sending || !t.value.trim(); };
    root.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { if (mine?.c !== +b.dataset.c) answer({ c: +b.dataset.c }); });
    root.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
      if (q.type === 'thx') { draft = { to: b.dataset.p, text: '' }; search = ''; render(); return; }
      if (mine?.p !== b.dataset.p) answer({ p: b.dataset.p });
    });
    // word cloud
    const wF = $('#wF');
    if (wF) {
      $('#w').oninput = e => { draft.word = e.target.value; };
      wF.onsubmit = e => { e.preventDefault(); const w = (draft.word || '').trim().replace(/\s+/g, ' ').slice(0, 25); if (!w) return; const list = [...(Array.isArray(mine?.w) ? mine.w : []), w].slice(0, q.words); draft.word = ''; answer({ w: list }); };
    }
    root.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => answer({ w: (mine?.w || []).filter((_, i) => i !== +b.dataset.rm) }));
    // open answers and rebus
    const tF = $('#tF');
    if (tF) tF.onsubmit = e => { e.preventDefault(); const v = (draft.text ?? mine?.t ?? '').trim().slice(0, q.maxLen || 60); if (v) { delete draft.text; answer({ t: v }); } };
    // scale and ranking
    root.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { draft.v = +b.dataset.v; render(); });
    $('#sBtn')?.addEventListener('click', () => { if (draft.v) { const v = draft.v; delete draft.v; answer({ v }); } });
    root.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
      const i = +b.dataset.i, base = draft.order?.length ? draft.order : (Array.isArray(mine?.o) ? [...mine.o] : []);
      draft.order = base.includes(i) ? base.slice(0, base.indexOf(i)) : [...base, i]; render();
    });
    $('#rReset')?.addEventListener('click', () => { draft.order = []; render(); });
    $('#rBtn')?.addEventListener('click', () => { const o = draft.order; if (o?.length === q.items.length) { draft.order = []; answer({ o }); } });
    // who is it
    const subF = $('#subF');
    if (subF) subF.onsubmit = e => { e.preventDefault(); const v = (draft.text ?? mySub?.t ?? '').trim().slice(0, 160); if (v) send(`sub/${game.rkey}/${uid}`, { t: v }, () => { delete draft.text; }); };
    // two truths and a lie
    const ttlF = $('#ttlF');
    if (ttlF) {
      [0, 1, 2].forEach(i => { const el = $('#f' + i); el.oninput = () => { draft['f' + i] = el.value; const b = ttlF.querySelector('[type=submit]'); const lie = draft.lie ?? mySub?.lie; if (b) b.disabled = sending || lie == null || ![0, 1, 2].every(k => String(draft['f' + k] ?? mySub?.['s' + k] ?? '').trim()); }; });
      root.querySelectorAll('[data-lie]').forEach(b => b.onclick = () => { draft.lie = +b.dataset.lie; render(); });
      ttlF.onsubmit = e => {
        e.preventDefault();
        const v = {}; [0, 1, 2].forEach(i => { v['s' + i] = String(draft['f' + i] ?? mySub?.['s' + i] ?? '').trim().slice(0, 120); });
        v.lie = draft.lie ?? mySub?.lie;
        if ([0, 1, 2].every(i => v['s' + i]) && v.lie != null) send(`sub/${game.rkey}/${uid}`, v, () => { draft = {}; });
      };
    }
    // bingo
    root.querySelectorAll('[data-sq]').forEach(b => b.onclick = () => { sheet = +b.dataset.sq; draft.bname = undefined; delete draft.bname; render(); $('#bname')?.focus(); });
    $('#bgX')?.addEventListener('click', () => { sheet = null; render(); });
    const bname = $('#bname'); if (bname) bname.oninput = () => { draft.bname = bname.value; };
    const saveBingo = marks => {
      const order = cardOrder(uid, q.size), lines = bingoLines(order, marks), v = { s: marks };
      if (typeof mine?.lt === 'number') v.lt = mine.lt; else if (lines.length) v.lt = TS;
      if (typeof mine?.ft === 'number') v.ft = mine.ft; else if (Object.keys(marks).length === q.size) v.ft = TS;
      sheet = null; delete draft.bname; answer(v);
    };
    $('#bgClear')?.addEventListener('click', () => { const m = { ...bingoMarks() }; delete m[sheet]; saveBingo(m); });
    const bgF = $('#bgF'); if (bgF) bgF.onsubmit = e => { e.preventDefault(); const n = bname.value.trim().replace(/\s+/g, ' ').slice(0, 24); if (n) saveBingo({ ...bingoMarks(), [sheet]: n }); };
    // gratitude
    $('#toX')?.addEventListener('click', () => { draft = {}; render(); });
    const thxF = $('#thxF');
    if (thxF) thxF.onsubmit = e => {
      e.preventDefault(); const to = draft.to, v = (draft.text || '').trim().slice(0, 200); if (!to || !v) return;
      send(`notes/${game.rkey}/${to}/${uid}`, { t: v }, () => { keep(sentKey(), [...new Set([...load(sentKey(), []), to])]); draft = {}; });
    };
  }
  function tick() {
    if (game?.phase !== 'round' || !game.durationMs || game.locked) return;
    const left = endAt() - api.now(), pt = $('#pt');
    if (pt) pt.textContent = Math.max(0, Math.ceil(left / 1000)) + 's';
    if (left <= 0 && pt) { sig = ''; render(); }
  }
}
