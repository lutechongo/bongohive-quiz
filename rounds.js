// The round types shared by the editor, the big screen, the phones and History:
// what each one stores, when it's ready to play, and how answers add up.
import { toArr } from './core.js';

const clip = (s, n) => String(s ?? '').trim().slice(0, n);
export const RTYPES = {
  poll:  { label: 'Poll', blurb: 'Vote on options, no right answer', seconds: 30, blank: () => ({ type: 'poll', q: '', options: ['', ''], live: true }) },
  cloud: { label: 'Word cloud', blurb: 'Words grow as more people say them', seconds: 60, blank: () => ({ type: 'cloud', q: '', words: 3 }) },
  wyr:   { label: 'Would you rather', blurb: 'Two choices, see how the room splits', seconds: 20, blank: () => ({ type: 'wyr', a: '', b: '' }) },
  tot:   { label: 'This or that', blurb: 'A quick series of pairs', seconds: 8, blank: () => ({ type: 'tot', a: '', b: '' }) },
  hye:   { label: 'Have you ever', blurb: 'Yes or no, see how many have', seconds: 15, blank: () => ({ type: 'hye', q: '' }) },
  open:  { label: 'Open answers', blurb: 'Short typed answers on a wall', seconds: 90, blank: () => ({ type: 'open', q: '', maxLen: 140 }) },
  scale: { label: 'Scale', blurb: 'Rate 1 to 10, see the average', seconds: 30, blank: () => ({ type: 'scale', q: '', max: 10, lo: '', hi: '' }) },
  rank:  { label: 'Ranking', blurb: 'Put items in order, see the top pick', seconds: 45, blank: () => ({ type: 'rank', q: '', items: ['', '', ''] }) },
  // Party games
  who:   { party: true, label: 'Who is it?', blurb: 'Guess who wrote each fact', seconds: 20, blank: () => ({ type: 'who', q: 'One surprising fact about you', turns: 0 }) },
  ttl:   { party: true, label: 'Two truths and a lie', blurb: 'Spot the lie', seconds: 25, blank: () => ({ type: 'ttl', turns: 5 }) },
  imp:   { party: true, label: 'Imposter', blurb: 'Find the one with a different word', seconds: 40, blank: () => ({ type: 'imp', word: '', odd: '' }) },
  bingo: { party: true, label: 'Human bingo', blurb: 'Find colleagues who match each square', seconds: 0, blank: () => ({ type: 'bingo', size: 16, squares: Array(16).fill('') }) },
  mlt:   { party: true, label: 'Most likely to', blurb: 'Vote for the colleague who fits', seconds: 20, blank: () => ({ type: 'mlt', q: '' }) },
  thx:   { party: true, label: 'Anonymous gratitude', blurb: 'Thank-you notes, sent anonymously', seconds: 0, blank: () => ({ type: 'thx', q: 'Thank a colleague', max: 5 }) },
  rebus: { party: true, label: 'Rebus', blurb: 'Work out the hidden phrase', seconds: 45, blank: () => ({ type: 'rebus', lines: '', image: '', answer: '' }) }
};
export const ALL_KEYS = Object.keys(RTYPES);
export const TYPE_KEYS = ALL_KEYS.filter(k => !RTYPES[k].party);
export const PARTY_KEYS = ALL_KEYS.filter(k => RTYPES[k].party);
export const SCORED = ['who', 'ttl', 'imp', 'bingo', 'rebus'];
/** Multi-step games: what the phones do before the guessing starts. */
export const FIRST_STEP = { who: 'collect', ttl: 'collect', imp: 'clues', thx: 'write', bingo: 'play' };

// Starter content the editor can drop in.
export const SAMPLES = {
  imp: [['Pineapple', 'Mango'], ['Nshima', 'Rice'], ['Lusaka', 'Ndola'], ['Tea', 'Coffee'], ['Laptop', 'Tablet'], ['Football', 'Netball'], ['Victoria Falls', 'Lake Kariba'], ['WhatsApp', 'Email'], ['Chitenge', 'Suit'], ['Minibus', 'Taxi']],
  bingo: ['Started at BongoHive this year', 'Has been to Victoria Falls 3+ times', 'Has run an event for 100+ people', 'Speaks 3 or more languages', 'Has a pet', 'Was born outside Lusaka',
    'Plays a musical instrument', 'Has given a talk on stage', 'Drinks tea, not coffee', 'Is the eldest sibling', 'Has run a 10K', 'Has a side hustle', 'Has worked from a café this month',
    'Can cook nshima for 20+ people', 'Has met a client in person this week', 'Has visited all 10 provinces'],
  rebus: [['HEAD\n---\nHEELS', 'Head over heels'], ['MIND\n---\nMATTER', 'Mind over matter'], ['STAND\n---\nI', 'I understand'], ['LINES\nREADING\nLINES', 'Reading between the lines'], ['CYCLE\nCYCLE\nCYCLE', 'Tricycle'], ['SEC        OND', 'Split second']],
  mlt: ['bring snacks to share?', 'become a famous chef?', 'reply to work emails at midnight?', 'organise the next team outing?', 'win a dance-off?', 'know the answer to any question?']
};
export const ICONS = {
  quiz: 'M9 12l2 2 4-4M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18', poll: 'M5 20V11M12 20V4M19 20v-6', cloud: 'M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 10.1 4 4 0 0 0 7 18z',
  wyr: 'M8 4L4 8l4 4M4 8h16M16 12l4 4-4 4M20 16H4', tot: 'M4 6h6v12H4zM14 6h6v12h-6z', hye: 'M12 21v-6M9 21v-8l-2-3 2-3h6l2 3-2 3v8M12 6.5a2 2 0 1 0 0-.01',
  open: 'M4 5h16v11H9l-5 4z', scale: 'M4 12h16M7 9v6M17 9v6M12 7v10', rank: 'M10 6h10M10 12h10M10 18h10M4 6h2M4 12h2M4 18h2', mix: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', check: 'M4 12.5 9.5 18 20 6', play: 'M7 5l12 7-12 7z', dl: 'M12 4v11M7 10l5 5 5-5M5 20h14', share: 'M18 8a3 3 0 1 0 0-.01M6 15a3 3 0 1 0 0-.01M18 22a3 3 0 1 0 0-.01M8.6 13.5l6.8-4M8.6 16.5l6.8 4',
  who: 'M12 12a4 4 0 1 0 0-8a4 4 0 1 0 0 8M4 21c0-4 4-6 8-6s8 2 8 6M17 3.5c1 .5 1.5 1.5 1.5 2.5', ttl: 'M5 6h14M5 12h14M5 18h9M18 16l3 3M21 16l-3 3', imp: 'M12 3a5 5 0 0 0-5 5v3h10V8a5 5 0 0 0-5-5M5 11h14M8 15h.01M16 15h.01M7 21c1-2 3-3 5-3s4 1 5 3',
  bingo: 'M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16', mlt: 'M12 3l2.6 5.6 6 .6-4.5 4 1.3 6-5.4-3.2-5.4 3.2 1.3-6-4.5-4 6-.6z', thx: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  rebus: 'M9 9a3 3 0 1 1 4 2.8c-.7.3-1 1-1 1.7V14M12 18h.01M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0'
};
export const icon = (k, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[k] || ICONS.mix}"/></svg>`;

/** A round as it is saved and played: unknown fields dropped, text trimmed, limits applied. */
export function cleanRound(r) {
  const t = RTYPES[r?.type] ? r.type : 'poll';
  const sec = r?.seconds === 0 ? 0 : Number.isFinite(+r?.seconds) && +r.seconds > 0 ? Math.min(600, Math.round(+r.seconds)) : RTYPES[t].seconds;
  const o = { type: t, seconds: sec };
  if (t === 'poll') Object.assign(o, { q: clip(r.q, 160), options: toArr(r.options).slice(0, 6).map(x => clip(x, 80)), live: r.live !== false });
  if (t === 'cloud') Object.assign(o, { q: clip(r.q, 160), words: Math.min(3, Math.max(1, +r.words || 3)) });
  if (t === 'wyr' || t === 'tot') Object.assign(o, { a: clip(r.a, 80), b: clip(r.b, 80) });
  if (t === 'hye' || t === 'open') Object.assign(o, { q: clip(r.q, 160) });
  if (t === 'open') o.maxLen = [80, 140, 280].includes(+r.maxLen) ? +r.maxLen : 140;
  if (t === 'scale') Object.assign(o, { q: clip(r.q, 160), max: +r.max === 5 ? 5 : 10, lo: clip(r.lo, 40), hi: clip(r.hi, 40) });
  if (t === 'rank') Object.assign(o, { q: clip(r.q, 160), items: toArr(r.items).slice(0, 6).map(x => clip(x, 60)) });
  if (t === 'who') Object.assign(o, { q: clip(r.q, 120) || 'One surprising fact about you', turns: [0, 5, 8, 12, 20].includes(+r.turns) ? +r.turns : 0 });
  if (t === 'ttl') o.turns = [0, 3, 5, 8].includes(+r.turns) ? +r.turns : 5;
  if (t === 'imp') Object.assign(o, { word: clip(r.word, 30), odd: clip(r.odd, 30) });
  if (t === 'bingo') { const size = +r.size === 9 ? 9 : 16, sq = toArr(r.squares).map(x => clip(x, 60)); o.size = size; o.squares = Array.from({ length: size }, (_, i) => sq[i] || ''); }
  if (t === 'mlt') o.q = clip(r.q, 160);
  if (t === 'thx') Object.assign(o, { q: clip(r.q, 80) || 'Thank a colleague', max: [3, 5, 10].includes(+r.max) ? +r.max : 5 });
  if (t === 'rebus') Object.assign(o, { lines: String(r.lines ?? '').split('\n').slice(0, 6).map(l => l.slice(0, 24)).join('\n').replace(/^\s+|\s+$/g, ''), answer: clip(r.answer, 60),
    image: typeof r.image === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(r.image) && r.image.length < 400000 ? r.image : '' });
  return o;
}
/** What still needs doing before a round can be played. Empty = ready. */
export function roundProblems(r) {
  const t = r.type, out = [];
  if (['poll', 'cloud', 'hye', 'open', 'scale', 'rank'].includes(t) && !r.q) out.push(t === 'hye' ? 'finish the "Have you ever…" sentence' : 'type the question');
  if (t === 'poll' && r.options.filter(Boolean).length < 2) out.push('fill in at least two options');
  if ((t === 'wyr' || t === 'tot') && (!r.a || !r.b)) out.push('fill in both options');
  if (t === 'rank' && r.items.filter(Boolean).length < 3) out.push('add at least three items');
  if (t === 'mlt' && !r.q) out.push('finish the "Who\'s most likely to…" sentence');
  if (t === 'imp' && (!r.word || !r.odd)) out.push('type both words');
  if (t === 'imp' && r.word && r.word.toLowerCase() === r.odd.toLowerCase()) out.push('make the two words different');
  if (t === 'bingo' && r.squares.some(x => !x)) out.push(`fill in all ${r.size} squares`);
  if (t === 'rebus' && !r.lines && !r.image) out.push('type the puzzle or add a picture');
  if (t === 'rebus' && !r.answer) out.push('type the answer');
  return out;
}
export const readyRounds = rs => toArr(rs).map(cleanRound).filter(r => !roundProblems(r).length).map(r => ({ ...r,
  ...(r.type === 'poll' ? { options: r.options.filter(Boolean) } : {}), ...(r.type === 'rank' ? { items: r.items.filter(Boolean) } : {}) }));

/** The heading people see for a round. */
export function prompt(r) {
  if (r.type === 'mlt') return "Who's most likely to… " + r.q.replace(/^who'?s most likely to\W*/i, '');
  if (r.type === 'who') return 'Who is it?';
  if (r.type === 'ttl') return 'Two truths and a lie';
  if (r.type === 'imp') return 'Imposter';
  if (r.type === 'bingo') return 'Find someone who…';
  if (r.type === 'thx') return r.q || 'Thank a colleague';
  if (r.type === 'rebus') return 'What phrase is this?';
  if (r.type === 'wyr') return 'Would you rather…';
  if (r.type === 'tot') return 'This or that?';
  if (r.type === 'hye') return 'Have you ever… ' + r.q.replace(/^have you ever\W*/i, '');
  return r.q;
}
/** For the one-tap types: what the buttons say. */
export function choices(r) {
  if (r.type === 'poll') return r.options;
  if (r.type === 'wyr' || r.type === 'tot') return [r.a, r.b];
  if (r.type === 'hye') return ['Yes, I have', 'Never'];
  return [];
}
export const isChoice = r => ['poll', 'wyr', 'tot', 'hye'].includes(r.type);
/** A short line describing a round in lists. */
export function summaryLine(r) {
  if (r.type === 'wyr' || r.type === 'tot') return `${r.a || '…'} or ${r.b || '…'}`;
  if (r.type === 'imp') return `${r.word || '…'} / ${r.odd || '…'}`;
  if (r.type === 'rebus') return r.answer || 'Puzzle';
  if (r.type === 'bingo') return `${r.size} squares`;
  if (r.type === 'who') return r.q;
  return prompt(r) || 'Untitled round';
}

const norm = w => String(w || '').toLowerCase().replace(/[^\p{L}\p{N}' -]/gu, '').replace(/\s+/g, ' ').trim();
/** Adds up the answers for one round. resp = { uid: { c | w | t | v | o, at } }. hidden = words or answers the host hid. */
export function tally(r, resp, hidden = {}) {
  const list = Object.entries(resp || {}).filter(([, a]) => a);
  const total = list.length;
  if (isChoice(r)) {
    const counts = choices(r).map(() => 0);
    for (const [, a] of list) if (Number.isInteger(a.c) && a.c >= 0 && a.c < counts.length) counts[a.c]++;
    return { kind: 'choice', counts, total: counts.reduce((x, y) => x + y, 0) };
  }
  if (r.type === 'cloud') {
    const m = new Map();
    for (const [, a] of list) for (const w of new Set(toArr(a.w).map(norm).filter(Boolean))) {
      const e = m.get(w) || { w, n: 0, shown: {} }; e.n++; m.set(w, e);
    }
    const words = [...m.values()].filter(e => !hidden[e.w.replace(/[.#$\/\[\]]/g, '_')]).sort((a, b) => b.n - a.n || a.w.localeCompare(b.w));
    return { kind: 'cloud', words, total };
  }
  if (r.type === 'open') {
    const answers = list.map(([uid, a]) => ({ uid, t: String(a.t || '').trim(), at: a.at || 0 })).filter(a => a.t && !hidden[a.uid]).sort((a, b) => a.at - b.at);
    return { kind: 'open', answers, total };
  }
  if (r.type === 'scale') {
    const counts = Array.from({ length: r.max }, () => 0); let sum = 0, n = 0;
    for (const [, a] of list) if (Number.isInteger(a.v) && a.v >= 1 && a.v <= r.max) { counts[a.v - 1]++; sum += a.v; n++; }
    return { kind: 'scale', counts, avg: n ? sum / n : 0, total: n };
  }
  if (r.type === 'rank') {
    const k = r.items.length, pts = r.items.map(() => 0), pos = r.items.map(() => 0); let n = 0;
    for (const [, a] of list) {
      const o = toArr(a.o).map(Number); if (o.length !== k || new Set(o).size !== k || o.some(i => !(i >= 0 && i < k))) continue;
      n++; o.forEach((item, place) => { pts[item] += k - place; pos[item] += place + 1; });
    }
    const items = r.items.map((t, i) => ({ i, t, pts: pts[i], avg: n ? pos[i] / n : 0 })).sort((a, b) => b.pts - a.pts || a.i - b.i);
    return { kind: 'rank', items, total: n };
  }
  return { kind: 'none', total };
}
export const pct = (n, of) => of ? Math.round(n / of * 100) : 0;

/** What phones may see of a round: no answers, no secret words. */
export function publicRound(r) {
  const o = { ...r };
  if (r.type === 'imp') { delete o.word; delete o.odd; }
  if (r.type === 'rebus') delete o.answer;
  return o;
}
/** Votes for people (most likely to, who is it, imposter): resp = { uid: { p: uid } }. */
export function tallyPeople(resp, players) {
  const m = {};
  for (const a of Object.values(resp || {})) if (a && typeof a.p === 'string' && players?.[a.p]) m[a.p] = (m[a.p] || 0) + 1;
  const list = Object.entries(m).map(([uid, n]) => ({ uid, n, name: players[uid].name })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  return { list, total: list.reduce((x, y) => x + y.n, 0) };
}
/** Rebus answers: case, spacing and punctuation don't matter, and one or two typos are fine. */
export const normAns = s => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^(a|an|the) /, '');
export function closeEnough(guess, answer) {
  const a = normAns(guess).replace(/ /g, ''), b = normAns(answer).replace(/ /g, '');
  if (!a || !b) return false;
  if (a === b) return true;
  const allow = b.length >= 12 ? 2 : b.length >= 5 ? 1 : 0;
  if (Math.abs(a.length - b.length) > allow) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length] <= allow;
}
const escH = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** A rebus puzzle: a picture, or lines of text where a line of --- draws a bar. */
export function rebusHTML(r, cls = '') {
  if (r.image) return `<div class="rebus ${cls}"><img src="${escH(r.image)}" alt="Rebus puzzle"></div>`;
  const lines = String(r.lines || '').split('\n');
  return `<div class="rebus ${cls}">${lines.map(l => /^\s*-{3,}\s*$/.test(l) ? '<i></i>' : `<span>${escH(l).replace(/ /g, '&nbsp;')}</span>`).join('')}</div>`;
}
/** A bingo card shuffled the same way every time for one person. */
export function cardOrder(uid, size) {
  let h = 2166136261; for (const c of String(uid)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const o = Array.from({ length: size }, (_, i) => i);
  for (let i = size - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
  return o;
}
/** Rows, columns and diagonals with every square marked. order = card position -> square index. */
export function bingoLines(order, marked) {
  const n = Math.round(Math.sqrt(order.length)), on = p => !!marked[order[p]], lines = [];
  for (let i = 0; i < n; i++) { lines.push([...Array(n)].map((_, j) => i * n + j)); lines.push([...Array(n)].map((_, j) => j * n + i)); }
  lines.push([...Array(n)].map((_, j) => j * n + j)); lines.push([...Array(n)].map((_, j) => j * n + n - 1 - j));
  return lines.filter(l => l.every(on));
}
