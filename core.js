import { FIREBASE_CONFIG } from './firebase-config.js';

export const DEMO = !FIREBASE_CONFIG || !FIREBASE_CONFIG.apiKey || FIREBASE_CONFIG.apiKey.startsWith('PASTE');
export const TS = { '.sv': 'timestamp' };           // server timestamp placeholder
export const LETTERS = ['A', 'B', 'C', 'D'];
export const POINTS = 20, BONUS = 10, MAX_Q = 200;
export const DEFAULT_TITLE = 'BongoHive 2026 Quiz';
export const DEMO_PIN = '2026';

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const toArr = v => Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : []);
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'));
export const hex = (txt, cls = '') => `<span class="hexl ${cls}">${esc(txt)}</span>`;

export const LEAD_MS = 3000, DRUM_MS = 4290, MAX_TB = 20;   // DRUM_MS = when the cymbal crashes in drumroll.mp3

/** Scores sorted for the leaderboard. Equal points share a place: pos is 1 + the number of people with more points. */
export function standings(scores) {
  const list = Object.entries(scores || {}).filter(([, s]) => s && typeof s === 'object')
    .map(([uid, s]) => ({ uid, name: String(s.name || 'Player'), score: +s.score || 0, correct: +s.correct || 0, fastest: +s.fastest || 0 }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  for (const p of list) { p.pos = 1 + list.filter(x => x.score > p.score).length; p.tied = list.filter(x => x.score === p.score).length > 1; }
  return list;
}
export const ranked = standings;
export const placeLabel = p => (p ? (p.tied ? 'Tied ' : '') + ordinal(p.pos) : '–');

/** A question as the app uses it, whatever shape the database returned. answers = indexes of every right option. */
export function cleanQ(q) {
  const options = toArr(q?.options).map(o => String(o ?? '').trim()).slice(0, 4);
  let answers = toArr(q?.answers).map(Number).filter(n => Number.isInteger(n) && n >= 0 && n < options.length);
  if (!answers.length && Number.isInteger(q?.correct)) answers = [q.correct];
  return { q: String(q?.q || '').trim(), options, answers: [...new Set(answers)].sort() };
}
/** What still needs doing before a question can be played. Empty array = ready. */
export function problems(q) {
  const out = [], filled = q.options.filter(o => String(o).trim());
  if (!String(q.q).trim()) out.push('type the question');
  if (filled.length < 2) out.push('fill in at least two options');
  if (!q.answers.some(j => String(q.options[j] || '').trim())) out.push('tick the right answer');
  return out;
}
export const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
export const isRight = (q, choice) => Array.isArray(q?.answers) && q.answers.includes(choice);

export async function connect(status = () => {}) { return DEMO ? demo() : firebase(status); }

const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error(what + ' took too long'), { code: 'timeout/' + what })), ms))]);

async function firebase(status) {
  const base = 'https://www.gstatic.com/firebasejs/10.14.1/';
  status('Loading the quiz…');
  const [{ initializeApp }, A, D] = await withTimeout(Promise.all([
    import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-database.js')
  ]), 20000, 'download');
  const app = initializeApp(FIREBASE_CONFIG);
  // Simple sign-in setup: no hidden helper page and no IndexedDB, which some phone browsers stall on.
  const auth = A.initializeAuth(app, { persistence: [A.browserLocalPersistence, A.browserSessionPersistence, A.inMemoryPersistence] });
  const db = D.getDatabase(app);
  status('Signing you in…');
  const user = await withTimeout((async () => {
    if (auth.authStateReady) await auth.authStateReady();
    return auth.currentUser || (await A.signInAnonymously(auth)).user;
  })(), 15000, 'sign-in');
  let offset = 0;
  D.onValue(D.ref(db, '.info/serverTimeOffset'), s => { offset = s.val() || 0; });
  const r = p => p ? D.ref(db, p) : D.ref(db);
  const errorHandlers = new Set();
  return {
    demo: false, uid: user.uid,
    on: (p, cb) => D.onValue(r(p), s => cb(s.val()), e => { console.warn('read failed', p, e.code); for (const h of errorHandlers) h(e, p); }),
    onError: h => errorHandlers.add(h),
    get: async p => (await D.get(r(p))).val(),
    set: (p, v) => D.set(r(p), v),
    update: (p, v) => D.update(r(p), v),
    remove: p => D.remove(r(p)),
    now: () => Date.now() + offset,
    onConnection: cb => D.onValue(D.ref(db, '.info/connected'), s => cb(!!s.val())),
    claimHost: pin => D.set(r('hosts/' + user.uid), pin),
    isHost: async () => { try { return (await D.get(r('hosts/' + user.uid))).val() != null; } catch { return false; } }
  };
}

/* Demo mode: the same calls, kept in this browser's storage and shared between its tabs. */
function demo() {
  const KEY = 'bh-quiz-demo';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  let tree = load();
  const subs = new Set();
  let uid = null;
  try { uid = sessionStorage.getItem('bh-quiz-uid'); } catch {}
  if (!uid) { uid = 'u' + Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('bh-quiz-uid', uid); } catch {} }
  const parts = p => String(p || '').split('/').filter(Boolean);
  const at = (t, p) => parts(p).reduce((o, k) => (o == null ? undefined : o[k]), t);
  const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  const resolve = v => (v == null ? null : JSON.parse(JSON.stringify(v, (k, x) => (x && x['.sv'] === 'timestamp' ? Date.now() : x))));
  function put(p, v) {
    const ks = parts(p);
    if (!ks.length) { tree = v || {}; return; }
    let o = tree;
    for (const k of ks.slice(0, -1)) { if (typeof o[k] !== 'object' || o[k] === null) o[k] = {}; o = o[k]; }
    if (v == null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = v;
  }
  const notify = () => { for (const s of subs) s.cb(clone(at(tree, s.p))); };
  const commit = () => { try { localStorage.setItem(KEY, JSON.stringify(tree)); } catch {} notify(); };
  window.addEventListener('storage', e => { if (e.key === KEY) { tree = load(); notify(); } });
  return {
    demo: true, uid,
    on(p, cb) { const s = { p, cb }; subs.add(s); setTimeout(() => subs.has(s) && cb(clone(at(tree, p)))); return () => subs.delete(s); },
    async get(p) { return clone(at(tree, p)); },
    async set(p, v) {
      if (/^answers\/[^/]+\/[^/]+$/.test(p) && at(tree, p) != null) throw new Error('already answered');
      put(p, resolve(v)); commit();
    },
    async update(p, obj) { for (const [k, v] of Object.entries(obj)) put((p ? p + '/' : '') + k, resolve(v)); commit(); },
    async remove(p) { put(p, null); commit(); },
    now: () => Date.now(),
    onConnection: cb => cb(true),
    onError: () => {},
    async claimHost(pin) { if (pin !== DEMO_PIN) throw new Error('PERMISSION_DENIED'); put('hosts/' + uid, pin); commit(); },
    async isHost() { return at(tree, 'hosts/' + uid) != null; }
  };
}
