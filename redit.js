// Editor for games made of rounds. Saves to games/<id>/deck as you type.
import { esc, TS, plural, toArr, shrinkImage } from './core.js';
import { RTYPES, TYPE_KEYS, PARTY_KEYS, ALL_KEYS, SAMPLES, icon, cleanRound, roundProblems, summaryLine, rebusHTML } from './rounds.js';

const SECS = [0, 8, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300];
const secLabel = s => !s ? 'No timer' : s < 60 ? s + ' seconds' : s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : plural(s / 60, 'minute');
const MAX_ROUNDS = 40;

export function start(api, root, opts = {}) {
  const $ = s => root.querySelector(s);
  let deck = null, sel = 0, saveT = null, status = 'Saved', armed = null;
  document.body.classList.add('lt');

  let meta = {}, played = false;
  api.on('meta', async m => { meta = m || {}; played = (meta.status || 'published') === 'published' && await opts.played?.(); if (deck) render(); });
  const EYE = 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6', SEND = 'M4 12l16-8-6 16-2.5-6.5z';
  const sv = (d, s = 17) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  api.get('deck').then(v => {
    deck = { title: '', description: '', kind: 'mix', ...(v || {}) };
    deck.rounds = toArr(deck.rounds).map(cleanRound);
    render();
  }).catch(() => { root.innerHTML = '<div class="lt-app"><main class="lt-main"><div class="lt-empty"><b>Couldn\'t load this game.</b><span class="mut">Check your connection and reload the page.</span></div></main></div>'; });

  const allowed = () => deck.kind === 'mix' || !RTYPES[deck.kind] ? ALL_KEYS : [deck.kind];
  let sampleAt = Math.floor(Math.random() * 10);
  function save(now) {
    clearTimeout(saveT); setStatus('Saving…');
    const go = async () => {
      try { await api.set('deck', { title: deck.title.trim().slice(0, 60) || 'Untitled game', description: deck.description.trim().slice(0, 140), kind: deck.kind, rounds: deck.rounds.map(cleanRound), updatedAt: TS }); setStatus('Saved'); }
      catch (e) { console.warn(e); setStatus("Couldn't save — check your connection"); }
    };
    if (now) go(); else saveT = setTimeout(go, 600);
  }
  function setStatus(t) { status = t; const el = $('#saveSt'); if (el) { el.textContent = t; el.classList.toggle('bad', /Couldn't/.test(t)); } }

  function render() {
    const rs = deck.rounds; if (sel >= rs.length) sel = Math.max(0, rs.length - 1);
    const notReady = rs.filter(r => roundProblems(r).length).length;
    const list = rs.map((r, i) => `<li class="re-item ${i === sel ? 'on' : ''} ${roundProblems(r).length ? 'todo' : ''}" data-i="${i}"><button type="button" class="re-pick" data-pick="${i}">
        <span class="re-n">${i + 1}</span><span class="re-t"><span class="re-k">${icon(r.type, 14)}${esc(RTYPES[r.type].label)}</span><span class="re-s" id="sum${i}">${esc(summaryLine(r))}</span></span></button>
        <span class="re-mv"><button type="button" class="lt-btn ghost sm ic" data-up="${i}" ${i ? '' : 'disabled'} aria-label="Move round ${i + 1} up">↑</button><button type="button" class="lt-btn ghost sm ic" data-down="${i}" ${i < rs.length - 1 ? '' : 'disabled'} aria-label="Move round ${i + 1} down">↓</button></span></li>`).join('');
    const tile = k => `<button type="button" class="re-add" data-add="${k}" ${rs.length >= MAX_ROUNDS ? 'disabled' : ''}><span class="re-ai">${icon(k, 20)}</span><span><b>${esc(RTYPES[k].label)}</b><span class="mut small">${esc(RTYPES[k].blurb)}</span></span><span class="re-plus" aria-hidden="true">+</span></button>`;
    const ks = allowed(), pal = ks.length > 1 ? ks.filter(k => !RTYPES[k].party).map(tile).join('') + '<b class="re-ph">Party games</b>' + ks.filter(k => RTYPES[k].party).map(tile).join('') : ks.map(tile).join('');
    root.innerHTML = `<div class="lt-app">${api.demo ? '<div class="banner">Demo mode: everything is saved in this browser only.</div>' : ''}
      <header class="lt-nav"><img src="logo-dark.png" alt="BongoHive" class="lt-logo"><b class="lt-brand">BH Fun</b>
      <button type="button" class="lt-btn ghost sm" id="backBtn">← Games</button><span class="re-st" id="saveSt" role="status">${esc(status)}</span>
      ${(() => { const pub = (meta.status || 'published') === 'published', k = pub ? (played ? 'played' : 'pub') : 'draft'; return `<span class="st ${k}">${pub ? (played ? 'Played' : 'Published') : 'Draft'}</span><span class="re-st">${pub ? 'Changes save straight to the published game' : 'Only you can see drafts'}</span>`; })()}
      <div class="lt-who"><span class="re-runmsg" id="runMsg" role="status"></span><button type="button" class="lt-ib" id="hlpBtn" title="How BH Fun works" aria-label="How BH Fun works">${sv('M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18', 19)}</button>
      <button type="button" class="lt-btn ghost sm" id="prvBtn">${sv(EYE)}Preview</button>
      ${(meta.status || 'published') === 'published' ? `<button type="button" class="lt-btn sm" id="runBtn" data-go="run">${sv(played ? 'M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4' : 'M7 5l12 7-12 7z')}${played ? 'Rerun' : 'Run'}</button>` : `<button type="button" class="lt-btn sm" id="runBtn" data-go="publish">${sv(SEND)}Publish</button>`}</div></header>
      <main class="lt-main re-main">
        <section class="re-meta"><div class="re-f"><label for="title"><b>Game name</b></label><input id="title" maxlength="60" value="${esc(deck.title)}" placeholder="e.g. Friday icebreaker"></div>
        <div class="re-f grow"><label for="desc"><b>Description</b> <span class="mut small">shown on phones when people join</span></label><input id="desc" maxlength="140" value="${esc(deck.description)}" placeholder="e.g. Quick votes to start the week. No wrong answers."></div></section>
        <div class="re-cols">
          <aside class="re-list"><div class="re-lh"><b>Rounds</b><span class="mut small">${rs.length ? plural(rs.length, 'round') : ''}${notReady ? ` · <span class="re-warn">${notReady} to finish</span>` : ''}</span></div>
            ${rs.length ? `<ol>${list}</ol>` : '<p class="mut small" style="margin:0">No rounds yet. Add one from the right.</p>'}</aside>
          <section class="re-ed" id="ed">${rs.length ? editor(rs[sel], sel) + addMore(rs[sel]) : `<div class="re-first"><b>Add your first round</b><span class="mut">${deck.kind === 'mix' ? 'Pick a round type. You can mix different types in one game.' : 'Each round is one question or one game for the room.'}</span>
            <div class="re-firstg">${allowed().map(k => `<button type="button" class="re-add big" data-add="${k}"><span class="re-ai">${icon(k, 22)}</span><span><b>+ ${esc(RTYPES[k].label)}</b><span class="mut small">${esc(RTYPES[k].blurb)}</span></span></button>`).join('')}</div></div>`}</section>
          <aside class="re-pal"><b>Add a round</b><span class="mut small" style="margin-top:-6px">Tap a type to add it after round ${rs.length ? sel + 1 : 1}.</span>${pal}${rs.length >= MAX_ROUNDS ? `<span class="mut small">That's the most rounds one game can have (${MAX_ROUNDS}).</span>` : ''}</aside>
        </div></main></div>`;
    bind();
  }
  const addMore = r => deck.rounds.length >= MAX_ROUNDS ? '' : `<button type="button" class="re-more" data-add="${r.type}">+ Add another ${esc(RTYPES[r.type].label)} round</button>`;
  const field = (id, label, val, max, ph = '', hint = '') => `<div class="re-f"><label for="${id}"><b>${label}</b>${hint ? ` <span class="mut small">${hint}</span>` : ''}</label><input id="${id}" data-k="${id}" maxlength="${max}" value="${esc(val)}" placeholder="${esc(ph)}"></div>`;
  const seg = (k, val, opts) => `<div class="lt-seg" role="group">${opts.map(([v, l]) => `<button type="button" data-seg="${k}" data-v="${v}" aria-pressed="${String(val) === String(v)}">${l}</button>`).join('')}</div>`;
  function editor(r, i) {
    const probs = roundProblems(r);
    let body = '';
    if (r.type === 'poll') body = `${field('q', 'Question', r.q, 160, 'e.g. Where should the team lunch be?')}
      <div class="re-f"><b>Options</b><div class="re-opts">${r.options.map((o, j) => `<div class="re-o"><span class="re-l">${'ABCDEF'[j]}</span><input data-opt="${j}" maxlength="80" value="${esc(o)}" placeholder="Option ${j + 1}" aria-label="Option ${j + 1}">${r.options.length > 2 ? `<button type="button" class="lt-btn ghost sm ic" data-delopt="${j}" aria-label="Remove option ${j + 1}">✕</button>` : ''}</div>`).join('')}</div>
      ${r.options.length < 6 ? '<button type="button" class="lt-btn ghost sm" id="addOpt" style="align-self:flex-start">+ Add option</button>' : ''}</div>
      <div class="re-f"><b>Results on the big screen</b>${seg('live', r.live, [[true, 'Show as votes come in'], [false, 'Hide until I show them']])}</div>`;
    if (r.type === 'cloud') body = `${field('q', 'Question', r.q, 160, 'e.g. One word for 2026?')}
      <div class="re-f"><b>Words per person</b>${seg('words', r.words, [[1, '1'], [2, '2'], [3, '3']])}<span class="mut small">Words get bigger the more people send them. You can hide any word from the big screen.</span></div>`;
    if (r.type === 'wyr' || r.type === 'tot') body = `${r.type === 'wyr' ? '<p class="re-pre">Would you rather…</p>' : '<p class="re-pre">This or that?</p>'}
      <div class="re-ab">${field('a', 'Option A', r.a, 80, r.type === 'wyr' ? 'e.g. work from the beach' : 'e.g. Tea')}<span class="re-or">or</span>${field('b', 'Option B', r.b, 80, r.type === 'wyr' ? 'e.g. work from a mountain cabin' : 'e.g. Coffee')}</div>
      ${r.type === 'tot' ? '<span class="mut small">This or that moves fast: when the timer ends the split shows for a few seconds, then the next pair comes up by itself.</span>' : ''}`;
    if (r.type === 'hye') body = `<div class="re-f"><label for="q"><b>Have you ever…</b></label><div class="re-pfx"><span>Have you ever…</span><input id="q" data-k="q" maxlength="160" value="${esc(r.q.replace(/^have you ever\W*/i, ''))}" placeholder="e.g. sent a message to the wrong group chat?"></div><span class="mut small">Phones show two buttons: "Yes, I have" and "Never".</span></div>`;
    if (r.type === 'open') body = `${field('q', 'Question', r.q, 160, 'e.g. What made you smile at work this year?')}
      <div class="re-f"><b>Longest answer</b>${seg('maxLen', r.maxLen, [[80, '80 characters'], [140, '140'], [280, '280']])}<span class="mut small">Answers show on a wall without names. You can hide any answer.</span></div>`;
    if (r.type === 'scale') body = `${field('q', 'Question', r.q, 160, 'e.g. How was your week?')}
      <div class="re-f"><b>Scale</b>${seg('max', r.max, [[5, '1 to 5'], [10, '1 to 10']])}</div>
      <div class="re-ab">${field('lo', 'Label for 1', r.lo, 40, 'e.g. Rough', 'optional')}${field('hi', `Label for ${r.max}`, r.hi, 40, 'e.g. Brilliant', 'optional')}</div>`;
    if (r.type === 'rank') body = `${field('q', 'Question', r.q, 160, 'e.g. Rank our 2026 events')}
      <div class="re-f"><b>Items to rank</b><div class="re-opts">${r.items.map((o, j) => `<div class="re-o"><span class="re-l">${j + 1}</span><input data-item="${j}" maxlength="60" value="${esc(o)}" placeholder="Item ${j + 1}" aria-label="Item ${j + 1}">${r.items.length > 3 ? `<button type="button" class="lt-btn ghost sm ic" data-delitem="${j}" aria-label="Remove item ${j + 1}">✕</button>` : ''}</div>`).join('')}</div>
      ${r.items.length < 6 ? '<button type="button" class="lt-btn ghost sm" id="addItem" style="align-self:flex-start">+ Add item</button>' : ''}<span class="mut small">Phones tap items in order. First place earns the most points.</span></div>`;
    const sampleBtn = (id, label) => `<button type="button" class="lt-btn ghost sm" id="${id}" style="align-self:flex-start">${label}</button>`;
    if (r.type === 'mlt') body = `<div class="re-f"><label for="q"><b>Who's most likely to…</b></label><div class="re-pfx"><span>Who's most likely to…</span><input id="q" data-k="q" maxlength="160" value="${esc(r.q.replace(/^who'?s most likely to\W*/i, ''))}" placeholder="e.g. bring snacks to share?"></div>
      <span class="mut small">Phones show everyone who joined, and people tap a name. Keep prompts kind.</span>${sampleBtn('sampleBtn', 'Suggest a kind prompt')}</div>`;
    if (r.type === 'who') body = `${field('q', 'What everyone writes', r.q, 120, 'One surprising fact about you')}
      <div class="re-f"><b>How many facts to guess</b>${seg('turns', r.turns, [[0, 'Everyone\'s'], [5, '5'], [8, '8'], [12, '12'], [20, '20']])}<span class="mut small">At the start, everyone writes a fact on their phone. The screen shows them one at a time without names, and everyone guesses who wrote it. 2 points for a right guess, and the writer gets 1 point for each wrong one.</span></div>`;
    if (r.type === 'ttl') body = `<div class="re-f"><b>How many storytellers</b>${seg('turns', r.turns, [[3, '3'], [5, '5'], [8, '8'], [0, 'Everyone']])}<span class="mut small">At the start, everyone writes two truths and a lie on their phone and marks the lie. Storytellers are picked at random from those who wrote one. Spotting the lie earns 2 points, and the storyteller gets 1 point for each person fooled.</span></div>`;
    if (r.type === 'imp') body = `<div class="re-ab">${field('word', 'Everyone else gets', r.word, 30, 'e.g. Pineapple')}${field('odd', 'The imposter gets', r.odd, 30, 'e.g. Mango')}</div>
      ${sampleBtn('sampleBtn', 'Use a sample pair')}<span class="mut small">Pick two words that are close, so the imposter doesn't realise their word is different. One random player gets the imposter word. Clues are said out loud, then everyone votes on their phone. Add one round per pair of words.</span>`;
    if (r.type === 'bingo') body = `<div class="re-f"><b>Card size</b>${seg('size', r.size, [[9, '3 × 3 (9 squares)'], [16, '4 × 4 (16 squares)']])}</div>
      <div class="re-f"><b>Squares</b><span class="mut small">Each phone gets these squares in a different order. Finish each one so it reads after “Find someone who…”.</span>
      <div class="re-sq">${r.squares.map((x, j) => `<input data-sq="${j}" maxlength="60" value="${esc(x)}" placeholder="Square ${j + 1}" aria-label="Square ${j + 1}">`).join('')}</div>${sampleBtn('sampleBtn', 'Fill empty squares with samples')}</div>`;
    if (r.type === 'thx') body = `${field('q', 'Heading on phones', r.q, 80, 'Thank a colleague')}
      <div class="re-f"><b>Notes each person can send</b>${seg('max', r.max, [[3, '3'], [5, '5'], [10, '10']])}<span class="mut small">Notes are never signed. The big screen only shows how many were sent. When you end writing time, everyone reads their notes on their phone and can download or share them.</span></div>`;
    if (r.type === 'rebus') body = `<div class="re-two"><div class="re-f"><label for="lines"><b>Puzzle</b> <span class="mut small">one line per row · a line of --- draws a bar</span></label>
      <textarea id="lines" data-k="lines" rows="5" maxlength="150" placeholder="HEAD&#10;---&#10;HEELS" ${r.image ? 'disabled' : ''}>${esc(r.lines)}</textarea>
      <div class="qpic">${r.image ? '<button type="button" class="lt-btn ghost sm danger" id="rmPic">Remove picture</button>' : '<label class="lt-btn ghost sm picbtn"><input type="file" accept="image/*" id="picIn" hidden>Or use a picture</label>'}</div></div>
      <div class="re-f"><b>Preview</b><div id="rbPrev" class="re-prev">${r.lines || r.image ? rebusHTML(r) : '<span class="mut small">Your puzzle shows here</span>'}</div></div></div>
      ${field('answer', 'Answer', r.answer, 60, 'e.g. Head over heels', 'only the big screen sees it')}<span class="mut small">Close spellings count. Faster right answers score more.</span>${sampleBtn('sampleBtn', 'Use a sample puzzle')}`;
    const noTimer = r.type === 'thx' || r.type === 'bingo', timerLabel = { who: 'Time to guess each fact', ttl: 'Time to vote on each storyteller', imp: 'Voting time', rebus: 'Time to answer' }[r.type] || 'Timer';
    return `<div class="re-eh"><span class="chip-t quiz">${icon(r.type, 15)}${esc(RTYPES[r.type].label)}</span><b>Round ${i + 1}</b><span style="flex:1"></span>
      <button type="button" class="lt-btn ghost sm" id="dupR" ${deck.rounds.length >= MAX_ROUNDS ? 'disabled' : ''}>Duplicate</button><button type="button" class="lt-btn ghost sm danger" id="delR">Delete</button></div>
      ${body}
      ${noTimer ? '' : `<div class="re-f"><label for="secs"><b>${timerLabel}</b></label><select id="secs">${SECS.map(s => `<option value="${s}" ${s === r.seconds ? 'selected' : ''}>${secLabel(s)}</option>`).join('')}${SECS.includes(r.seconds) ? '' : `<option selected value="${r.seconds}">${secLabel(r.seconds)}</option>`}</select>
      <span class="mut small">${r.seconds ? 'Answers close when the timer ends. You can also close them early.' : 'Answers stay open until you move on.'}</span></div>`}
      <p class="re-todo" id="todo" ${probs.length ? '' : 'hidden'}>To finish this round: ${esc(probs.join(', '))}.</p>`;
  }
  function refreshRound() {
    const r = deck.rounds[sel], probs = roundProblems(r), s = $('#sum' + sel), t = $('#todo');
    if (s) s.textContent = summaryLine(r);
    $(`.re-item[data-i="${sel}"]`)?.classList.toggle('todo', probs.length > 0);
    if (t) { t.hidden = !probs.length; t.textContent = `To finish this round: ${probs.join(', ')}.`; }

  }
  function bind() {
    $('#backBtn').onclick = () => { save(true); setTimeout(() => opts.onBack?.(), 250); };
    $('#hlpBtn').onclick = () => opts.onHelp?.();
    const check = () => {
      const rs = deck.rounds, bad = rs.findIndex(x => roundProblems(x).length), msg = $('#runMsg');
      if (!rs.length) { msg.textContent = 'Add a round first'; return false; }
      if (bad >= 0) { sel = bad; render(); $('#runMsg').textContent = `Finish round ${bad + 1} first`; $('#todo')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return false; }
      return true;
    };
    $('#prvBtn').onclick = () => { if (check()) { save(true); setTimeout(() => opts.onPreview?.(), 300); } };
    $('#runBtn').onclick = e => {
      if (e.currentTarget.dataset.go === 'publish') { if (check()) { save(true); setTimeout(() => opts.onPublish?.(), 300); } return; }
      const rs = deck.rounds, bad = rs.findIndex(x => roundProblems(x).length), msg = $('#runMsg');
      if (!rs.length) { msg.textContent = 'Add a round first'; return; }
      if (bad >= 0) { sel = bad; render(); $('#runMsg').textContent = `Finish round ${bad + 1} first`; $('#todo')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      save(true); setTimeout(() => opts.onRun?.(), 300);
    };
    $('#title').oninput = e => { deck.title = e.target.value; save(); };
    $('#desc').oninput = e => { deck.description = e.target.value; save(); };
    root.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { sel = +b.dataset.pick; render(); });
    root.querySelectorAll('[data-up],[data-down]').forEach(b => b.onclick = () => {
      const i = +(b.dataset.up ?? b.dataset.down), j = b.dataset.up != null ? i - 1 : i + 1, rs = deck.rounds;
      [rs[i], rs[j]] = [rs[j], rs[i]]; sel = j; save(); render();
    });
    root.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
      if (deck.rounds.length >= MAX_ROUNDS) return;
      const k = b.dataset.add, r = cleanRound({ ...RTYPES[k].blank(), seconds: RTYPES[k].seconds });
      deck.rounds.splice(deck.rounds.length ? sel + 1 : 0, 0, r); sel = deck.rounds.length === 1 ? 0 : sel + 1; save(); render();
      ($('#ed input') || $('#ed'))?.focus();
    });
    const r = deck.rounds[sel]; if (!r) return;
    const upd = () => { save(); refreshRound(); };
    root.querySelectorAll('#ed [data-k]').forEach(inp => inp.oninput = () => { r[inp.dataset.k] = inp.value; upd(); });
    root.querySelectorAll('#ed [data-opt]').forEach(inp => inp.oninput = () => { r.options[+inp.dataset.opt] = inp.value; upd(); });
    root.querySelectorAll('#ed [data-item]').forEach(inp => inp.oninput = () => { r.items[+inp.dataset.item] = inp.value; upd(); });
    root.querySelectorAll('#ed [data-delopt]').forEach(b => b.onclick = () => { r.options.splice(+b.dataset.delopt, 1); save(); render(); });
    root.querySelectorAll('#ed [data-delitem]').forEach(b => b.onclick = () => { r.items.splice(+b.dataset.delitem, 1); save(); render(); });
    $('#addOpt')?.addEventListener('click', () => { r.options.push(''); save(); render(); root.querySelector(`[data-opt="${r.options.length - 1}"]`)?.focus(); });
    $('#addItem')?.addEventListener('click', () => { r.items.push(''); save(); render(); root.querySelector(`[data-item="${r.items.length - 1}"]`)?.focus(); });
    root.querySelectorAll('#ed [data-seg]').forEach(b => b.onclick = () => { const k = b.dataset.seg, v = b.dataset.v; r[k] = v === 'true' ? true : v === 'false' ? false : +v; if (k === 'size') { const c = cleanRound(r); r.squares = c.squares; } save(); render(); });
    $('#secs')?.addEventListener('change', e => { r.seconds = +e.target.value; save(); render(); });
    root.querySelectorAll('#ed [data-sq]').forEach(inp => inp.oninput = () => { r.squares[+inp.dataset.sq] = inp.value; upd(); });
    const prev = () => { const p = $('#rbPrev'); if (p) p.innerHTML = r.lines || r.image ? rebusHTML(cleanRound(r)) : '<span class="mut small">Your puzzle shows here</span>'; };
    $('#lines')?.addEventListener('input', prev);
    $('#rmPic')?.addEventListener('click', () => { r.image = ''; save(); render(); });
    $('#picIn')?.addEventListener('change', async e => { const f = e.target.files?.[0]; if (!f) return; try { r.image = await shrinkImage(f); save(); render(); } catch { const t = $('#todo'); if (t) { t.hidden = false; t.textContent = "Couldn't use that picture. Try a JPG or PNG."; } } });
    $('#sampleBtn')?.addEventListener('click', () => {
      const k = sampleAt++;
      if (r.type === 'imp') { const [a, b] = SAMPLES.imp[k % SAMPLES.imp.length]; r.word = a; r.odd = b; }
      if (r.type === 'mlt') r.q = SAMPLES.mlt[k % SAMPLES.mlt.length];
      if (r.type === 'rebus') { const [l, a] = SAMPLES.rebus[k % SAMPLES.rebus.length]; r.lines = l; r.answer = a; r.image = ''; }
      if (r.type === 'bingo') { const pool = SAMPLES.bingo.filter(x => !r.squares.includes(x)); r.squares = r.squares.map(x => x || pool.shift() || ''); }
      save(); render();
    });
    $('#dupR').onclick = () => { deck.rounds.splice(sel + 1, 0, cleanRound(JSON.parse(JSON.stringify(r)))); sel++; save(); render(); };
    $('#delR').onclick = e => {
      const b = e.currentTarget;
      if (armed !== b) { armed = b; b.textContent = 'Tap again to delete'; setTimeout(() => { if (armed === b) { armed = null; b.textContent = 'Delete'; } }, 3000); return; }
      armed = null; deck.rounds.splice(sel, 1); sel = Math.max(0, sel - 1); save(); render();
    };
  }
}
