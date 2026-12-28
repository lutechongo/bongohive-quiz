// Preview: the real big screen and a real phone, side by side, running on a sandbox database with pretend players.
// Nothing here touches the live database, and nobody can join.
import { esc, sandbox, toArr, cleanQ, problems, LEAD_MS, POINTS, plural } from './core.js';
import { readyRounds, publicRound, RTYPES, FIRST_STEP, prompt, choices, isChoice, closeEnough, SAMPLES } from './rounds.js';
import { applyHost, screenPref, svg, SUN, MOON } from './theme.js';

const YOU = 'p-you';
const NAMES = ['Chanda', 'Mwila', 'Bupe', 'Kelvin', 'Ruth', 'Mutale', 'Thandiwe', 'Joseph', 'Grace', 'Musonda', 'Kondwani', 'Mapalo'];
const WORDS = ['growth', 'teamwork', 'growth', 'hustle', 'fun', 'teamwork', 'growth', 'learning', 'family', 'bold', 'fun', 'impact'];
const OPEN = ['The Hive Awards night', 'Shipping a project on time', 'Friday lunches', 'Our team retreat', 'Learning something new every week', 'Great colleagues', 'Winning a new client', 'The end of year party', 'Helping a startup launch', 'Coffee chats', 'Hackathon weekend'];
const FACTS = ['I have been to all 10 provinces of Zambia.', 'I was a junior chess champion.', 'I can cook nshima for 50 people.', 'I once met a famous footballer at the airport.', 'I have run a half marathon.', 'I can play three instruments.'];
const STMTS = [['I have climbed Mount Mulanje.', 'I speak four languages.', 'I have never eaten a mango.'], ['I was born on a boat.', 'I have two dogs.', 'I used to sing in a choir.'], ['I have visited 12 countries.', 'I can juggle.', 'I have met the president.']];
const NOTES = ['Thank you for staying late to help me fix the client demo. You made my week.', 'You always explain things without making anyone feel slow. Thank you.'];
const STAGES = [['lobby', 'Lobby'], ['answer', 'Answering'], ['results', 'Results'], ['end', 'End']];

export async function start(root, opts) {
  document.body.classList.add('lt'); applyHost();
  const g = opts.game, isR = g.meta.type === 'rounds', body = (isR ? g.deck : g.quiz) || {};
  const items = isR ? readyRounds(body.rounds) : toArr(body.questions).map(cleanQ).filter(q => !problems(q).length);
  const n = items.length, title = String(body.title || 'Untitled game');
  let idx = 0, stage = 'lobby', theme = screenPref();
  const pub = (g.meta.status || 'published') === 'published';
  const seed = (i => () => (i = (i * 16807) % 2147483647) / 2147483647)(42);
  const pick = a => a[Math.floor(seed() * a.length)];
  const uids = NAMES.map((_, i) => i === 0 ? YOU : 'p' + i), others = uids.slice(1);
  const players = Object.fromEntries(uids.map((u, i) => [u, { name: NAMES[i], joinedAt: Date.now() - (60 - i) * 1000 }]));
  const nameOf = u => players[u]?.name || 'Someone';
  const sb = sandbox(), hostApi = sb.as('host').scope('rooms/PREV'), phoneApi = sb.as(YOU).scope('rooms/PREV');

  root.innerHTML = `<div class="lt-app">
    <div class="pv-top"><button type="button" class="lt-btn ghost sm" id="pvBack">← ${opts.mine ? 'Back to editing' : 'Back'}</button><b>Preview</b><span class="mut">${esc(title)}</span>
      <span class="st ${pub ? 'pub' : 'draft'}">${pub ? 'Published' : 'Draft'}</span>
      <span style="margin-left:auto"></span>${opts.mine && !pub ? `<button type="button" class="lt-btn" id="pvPub">${svg('M4 12l16-8-6 16-2.5-6.5z', 17)}Publish</button>` : ''}</div>
    <div class="pv-bar"><div style="display:flex;align-items:center;gap:8px"><button type="button" class="lt-btn ghost sm" id="pvPrev" aria-label="Previous">‹</button><span id="pvLabel" style="font-weight:500;min-width:230px;text-align:center"></span><button type="button" class="lt-btn ghost sm" id="pvNext" aria-label="Next">›</button></div>
      <div class="pv-seg" role="group" aria-label="Stage">${STAGES.map(([k, t]) => `<button type="button" data-st="${k}">${t}</button>`).join('')}</div>
      <div style="margin-left:auto;display:flex;align-items:center;gap:10px"><span class="mut small">Game screens</span><div class="pv-seg" role="group" aria-label="Game screens"><button type="button" data-th="dark">${svg(MOON, 15)}Dark</button><button type="button" data-th="light">${svg(SUN, 15)}Light</button></div></div></div>
    <div class="pv-body"><div class="pv-col"><span class="pv-lab">BIG SCREEN · what the room sees</span><div class="pv-frame pv-big" id="bigF"><div class="pv-in" id="bigIn"></div></div>
        <span class="pv-note">${NAMES.length - 1} pretend players are filling in answers. Nothing is saved, and no one can join a preview. You can click the big screen's buttons too.</span></div>
      <div class="pv-col"><span class="pv-lab">PHONE · what players see</span><div class="pv-frame pv-phone" id="phF"><div class="pv-in" id="phIn"></div></div>
        <span class="pv-note" style="max-width:270px">Tap on this phone to try the round yourself, as ${NAMES[0]}.</span></div></div></div>`;
  const $ = s => root.querySelector(s);
  $('#pvBack').onclick = () => opts.onBack?.();
  $('#pvPub')?.addEventListener('click', () => opts.onPublish?.());

  // size the two frames to the window
  function fit() {
    const avail = Math.max(520, Math.min(window.innerWidth - 56 - 300 - 40, 1000)), k = avail / 1440, pk = Math.min(0.66, (window.innerHeight - 200) / 844);
    Object.assign($('#bigF').style, { width: avail + 'px', height: Math.round(810 * k) + 'px' }); $('#bigIn').style.transform = `scale(${k})`;
    Object.assign($('#phF').style, { width: Math.round(390 * pk) + 'px', height: Math.round(844 * pk) + 'px' }); $('#phIn').style.transform = `scale(${pk})`;
  }
  fit(); window.addEventListener('resize', fit);

  sb.load(state());
  const [hostMod, phoneMod] = await Promise.all([import(isR ? './rhost.js' : './host.js'), import(isR ? './rplayer.js' : './player.js')]);
  const base = new URL('./', location.href); base.search = ''; base.hash = '';
  hostMod.start(hostApi, $('#bigIn'), { mode: 'run', code: '1234', joinUrl: base.href + '?code=1234', joinLabel: base.host + base.pathname.replace(/\/$/, ''), preview: true, themeEl: $('#bigIn'), onBack: () => {} });
  phoneMod.start(phoneApi, $('#phIn'), { themeEl: $('#phIn'), showError: () => {} });
  // when the big screen moves on by itself (a timer, or you click its buttons), keep the stage tabs in step
  hostApi.on('game', gm => { if (!gm) return; stage = stageOf(gm); const i = gm.idx ?? gm.index; if (typeof i === 'number' && gm.kind !== 'tb' && stage !== 'lobby' && stage !== 'end') idx = i; bar(); });

  root.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { stage = b.dataset.st; reload(); });
  root.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { theme = b.dataset.th; hostApi.update('game', { theme }); bar(); });
  $('#pvPrev').onclick = () => { if (stage === 'end') { stage = 'results'; idx = n - 1; } else if (stage === 'lobby') return; else if (idx > 0) idx--; else stage = 'lobby'; reload(); };
  $('#pvNext').onclick = () => { if (stage === 'lobby') { stage = 'answer'; idx = 0; } else if (stage === 'end') return; else if (idx < n - 1) idx++; else stage = 'end'; reload(); };
  bar();

  function reload() { sb.load(state()); bar(); }
  function bar() {
    root.querySelectorAll('[data-st]').forEach(b => b.setAttribute('aria-pressed', b.dataset.st === stage));
    root.querySelectorAll('[data-th]').forEach(b => b.setAttribute('aria-pressed', b.dataset.th === theme));
    const unit = isR ? 'round' : 'question', U = isR ? 'Round' : 'Question', it = items[idx];
    $('#pvLabel').textContent = stage === 'lobby' ? `Before ${unit} 1` : stage === 'end' ? `After ${unit} ${n}` : `${U} ${idx + 1} of ${n}${isR && it ? ' · ' + RTYPES[it.type].label : ''}`;
    $('#pvPrev').disabled = stage === 'lobby'; $('#pvNext').disabled = stage === 'end';
  }
  function stageOf(gm) {
    if (!gm || gm.phase === 'lobby') return 'lobby';
    if (['end', 'final', 'done', 'drumroll', 'tie'].includes(gm.phase)) return 'end';
    if (gm.phase === 'results' || gm.phase === 'reveal' || ['reveal', 'done', 'read'].includes(gm.step)) return 'results';
    return 'answer';
  }

  /* ---------- pretend data ---------- */
  function state() {
    const room = { meta: { kind: isR ? 'rounds' : 'quiz', hostUid: 'host', createdAt: Date.now() }, players, game: { phase: 'lobby', title, description: body.description || '', theme } };
    if (isR) room.deck = { ...body, rounds: body.rounds };
    else room.quiz = body;
    if (stage === 'lobby' || !n) return { rooms: { PREV: room } };
    if (!isR) return { rooms: { PREV: quizState(room) } };
    if (stage === 'end') { room.game = { ...room.game, phase: 'end', total: n }; room.pts = pretendPoints(); return { rooms: { PREV: room } }; }
    return { rooms: { PREV: roundState(room, items[idx], idx, stage === 'results') } };
  }
  function pretendPoints() {
    if (!items.some(r => ['who', 'ttl', 'imp', 'bingo', 'rebus'].includes(r.type))) return {};
    return Object.fromEntries(uids.map((u, i) => [u, Math.max(2, 26 - i * 2 - Math.floor(seed() * 3))]));
  }
  function quizState(room) {
    const q = items[idx], now = Date.now(), key = String(idx), right = new Set(q.answers);
    const ans = {}; let ok = 0; const counts = q.options.map(() => 0);
    others.forEach((u, i) => { const c = seed() < 0.6 ? q.answers[0] : Math.floor(seed() * q.options.length); counts[c]++; if (right.has(c)) ok++; ans[u] = { choice: c, at: now - 3000 + i * 200 }; });
    const scores = Object.fromEntries(uids.map((u, i) => [u, { name: nameOf(u), score: Math.max(0, (idx + 1) * POINTS - (i % 4) * POINTS), correct: Math.max(0, idx + 1 - (i % 4)) }]));
    room.answers = { [key]: ans }; room.scores = scores;
    const cur = { q: q.q, options: q.options, ...(q.image ? { image: q.image } : {}) };
    if (stage === 'end') { room.game = { ...room.game, phase: 'final', startedAt: now, total: n }; return room; }
    if (stage === 'results') { room.game = { ...room.game, phase: 'reveal', kind: 'main', index: idx, key, total: n, current: cur, startedAt: now - 20000, leadMs: LEAD_MS, durationMs: LEAD_MS + 30000, reveal: { key, answers: q.answers, counts, answered: others.length, right: ok }, tbUsed: 0 }; return room; }
    room.game = { ...room.game, phase: 'question', kind: 'main', index: idx, key, total: n, current: cur, startedAt: now - LEAD_MS, leadMs: LEAD_MS, durationMs: LEAD_MS + Math.min(120, Math.max(10, +body.seconds || 30)) * 1000, reveal: null, tbUsed: 0 };
    return room;
  }
  function roundState(room, r, i, done) {
    const now = Date.now(), rk = `r${i}tP`, t = r.type;
    const gm = { ...room.game, phase: 'round', idx: i, total: n, rkey: rk, key: rk, round: publicRound(r), step: FIRST_STEP[t] || null, startedAt: now, durationMs: 0, showing: t === 'poll' ? r.live === true : false, locked: false };
    const resp = {}, put = (key, u, v) => { (resp[key] = resp[key] || {})[u] = { ...v, at: now - 4000 + Math.floor(seed() * 3000) }; };
    if (isChoice(r)) others.forEach(u => put(rk, u, { c: seed() < 0.55 ? 0 : Math.floor(seed() * choices(r).length) }));
    if (t === 'cloud') others.forEach((u, k) => put(rk, u, { w: [WORDS[k % WORDS.length], ...(seed() < 0.5 ? [pick(WORDS)] : [])] }));
    if (t === 'open') others.forEach((u, k) => put(rk, u, { t: OPEN[k % OPEN.length] }));
    if (t === 'scale') others.forEach(u => put(rk, u, { v: Math.max(1, Math.min(r.max, Math.round(r.max * (0.55 + seed() * 0.45)))) }));
    if (t === 'rank') others.forEach(u => { const o = r.items.map((_, k) => k).sort(() => seed() - 0.5); put(rk, u, { o }); });
    if (t === 'mlt') others.forEach(u => put(rk, u, { p: seed() < 0.4 ? 'p3' : pick(uids) }));
    if (t === 'rebus') others.forEach(u => put(rk, u, { t: seed() < 0.6 ? r.answer : pick(['over the top', 'head first', 'upside down']) }));
    if (t === 'bingo') others.forEach((u, k) => { const s = {}; for (let j = 0; j < r.size; j++) if (k === 0 || seed() < 0.3) s[j] = pick(NAMES); put(rk, u, { s, ...(k === 0 ? { lt: now - 5000, ft: now - 2000 } : {}) }); });
    if (t === 'who' || t === 'ttl') {
      const sub = {}, order = others.slice(0, t === 'who' ? 5 : 3);
      order.forEach((u, k) => { sub[u] = t === 'who' ? { t: FACTS[k % FACTS.length], at: now } : { s0: STMTS[k % 3][0], s1: STMTS[k % 3][1], s2: STMTS[k % 3][2], lie: k % 3, at: now }; });
      room.sub = { [rk]: sub }; room.priv = { [rk]: { order } };
      const author = order[0], e = sub[author], key = rk + '_0';
      others.filter(u => u !== author).forEach(u => put(key, u, t === 'who' ? { p: seed() < 0.5 ? author : pick(others) } : { c: seed() < 0.5 ? e.lie : Math.floor(seed() * 3) }));
      Object.assign(gm, { step: done ? 'reveal' : 'guess', key, locked: done, turn: t === 'who' ? { i: 0, n: order.length, t: e.t, ...(done ? { author: { uid: author, name: nameOf(author) } } : {}) } : { i: 0, n: order.length, uid: author, name: nameOf(author), s: [e.s0, e.s1, e.s2], ...(done ? { lie: e.lie } : {}) } });
      if (done) room.pts = { [author]: 3, p2: 2, p4: 2, p6: 2 };
    }
    if (t === 'imp') {
      const imp = 'p5', sec = Object.fromEntries(uids.map(u => [u, { w: u === imp ? r.odd : r.word }]));
      room.secret = { [rk]: sec }; room.priv = { [rk]: { imp } };
      if (done) { const key = rk + '_v'; others.forEach(u => put(key, u, { p: seed() < 0.6 ? imp : pick(others.filter(x => x !== u)) })); Object.assign(gm, { step: 'reveal', key, locked: true, reveal: { imp, name: nameOf(imp), word: r.word, odd: r.odd, caught: true } }); }
    }
    if (t === 'thx') {
      const notes = {}; others.forEach((u, k) => { const to = others[(k + 3) % others.length]; ((notes[to] = notes[to] || {})[u] = { t: pick(NOTES), at: now }); });
      notes[YOU] = { p2: { t: NOTES[0], at: now }, p7: { t: NOTES[1], at: now } };
      room.notes = { [rk]: notes };
      if (done) Object.assign(gm, { step: 'read', locked: true });
    }
    if (t === 'bingo' && done) Object.assign(gm, { step: 'done', locked: true });
    if (done && !['who', 'ttl', 'imp', 'thx', 'bingo'].includes(t)) {
      Object.assign(gm, { phase: 'results', showing: true, locked: true });
      if (t === 'rebus') { const right = Object.values(resp[rk] || {}).filter(a => closeEnough(a.t, r.answer)).length; gm.reveal = { answer: r.answer, right }; }
    }
    room.resp = resp; room.game = gm;
    return room;
  }
}
