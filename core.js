import { FIREBASE_CONFIG } from './firebase-config.js';

export const DEMO = !FIREBASE_CONFIG || !FIREBASE_CONFIG.apiKey || FIREBASE_CONFIG.apiKey.startsWith('PASTE');
export const TS = { '.sv': 'timestamp' };           // server timestamp placeholder
export const LETTERS = ['A', 'B', 'C', 'D'];
export const POINTS = 20, MAX_Q = 200;
export const DEFAULT_TITLE = 'BH Fun quiz';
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
    .map(([uid, s]) => ({ uid, name: String(s.name || 'Player'), score: +s.score || 0, correct: +s.correct || 0 }))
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
  const out = { q: String(q?.q || '').trim(), options, answers: [...new Set(answers)].sort() };
  if (typeof q?.image === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(q.image) && q.image.length < 400000) out.image = q.image;
  return out;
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

export const HOST_DOMAIN = 'bongohive.co.zm';
/** A host is a signed-in Google account on the BongoHive domain. Players are anonymous. */
export const isHostUser = u => !!u && !u.anonymous && !!u.verified && new RegExp('@' + HOST_DOMAIN.replace(/\./g, '\\.') + '$', 'i').test(u.email || '');
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** connect(status, { anon }) — anon: true signs players in anonymously; hosts pass anon: false and sign in with Google. */
export async function connect(status = () => {}, opts = {}) { return DEMO ? demo(opts) : firebase(status, opts); }

const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error(what + ' took too long'), { code: 'timeout/' + what })), ms))]);

// Firebase refuses to save a value that holds undefined anywhere, so drop those before every write.
const prune = v => Array.isArray(v) ? v.map(x => x === undefined ? null : prune(x))
  : v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, prune(x)])) : v;
/** The same calls on every api; scope('rooms/4821') returns one whose paths start there. */
function build(core) {
  const make = prefix => {
    const P = p => prefix ? (p ? prefix + '/' + p : prefix) : (p || '');
    return {
      get demo() { return core.demo; }, get uid() { return core.uid(); }, get user() { return core.user(); },
      on: (p, cb) => core.on(P(p), cb), get: p => core.get(P(p)), set: (p, v) => core.set(P(p), prune(v)), update: (p, v) => core.update(P(p), prune(v)), remove: p => core.remove(P(p)),
      txn: (p, fn) => core.txn(P(p), fn), now: () => core.now(), onConnection: cb => core.onConnection(cb), onError: h => core.onError(h),
      onUser: cb => core.onUser(cb), signInGoogle: () => core.signInGoogle(), signOut: () => core.signOut(), authError: () => core.authError(),
      scope: q => make(P(q)), prefix
    };
  };
  return make('');
}

async function firebase(status, { anon = true } = {}) {
  const base = 'https://www.gstatic.com/firebasejs/10.14.1/';
  status('Loading…');
  const [{ initializeApp }, A, D] = await withTimeout(Promise.all([
    import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-database.js')
  ]), 20000, 'download');
  const app = initializeApp(FIREBASE_CONFIG);
  // Simple sign-in setup: no hidden helper page and no IndexedDB, which some phone browsers stall on.
  // Hosts also need the popup helper for Google sign-in, so only the host page loads it.
  const auth = A.initializeAuth(app, { persistence: [A.browserLocalPersistence, A.browserSessionPersistence, A.inMemoryPersistence], ...(anon ? {} : { popupRedirectResolver: A.browserPopupRedirectResolver }) });
  const db = D.getDatabase(app);
  status('Signing you in…');
  let authErr = null;
  await withTimeout((async () => {
    if (auth.authStateReady) await auth.authStateReady();
    if (!anon) { try { await A.getRedirectResult(auth); } catch (e) { authErr = e; } return; }
    if (!auth.currentUser) await A.signInAnonymously(auth);
  })(), 15000, 'sign-in');
  let offset = 0;
  D.onValue(D.ref(db, '.info/serverTimeOffset'), s => { offset = s.val() || 0; });
  const r = p => p ? D.ref(db, p) : D.ref(db);
  const errorHandlers = new Set();
  const toUser = u => u ? { uid: u.uid, email: u.email || '', name: u.displayName || (u.email || '').split('@')[0] || 'Host', photo: u.photoURL || '', anonymous: u.isAnonymous, verified: u.emailVerified } : null;
  return build({
    demo: false, uid: () => auth.currentUser?.uid || null, user: () => toUser(auth.currentUser),
    on: (p, cb) => D.onValue(r(p), s => cb(s.val()), e => { console.warn('read failed', p, e.code); for (const h of errorHandlers) h(e, p); }),
    onError: h => errorHandlers.add(h),
    get: async p => (await D.get(r(p))).val(),
    set: (p, v) => D.set(r(p), v),
    update: (p, v) => D.update(r(p), v),
    remove: p => D.remove(r(p)),
    txn: async (p, fn) => { const res = await D.runTransaction(r(p), fn, { applyLocally: false }); return { committed: res.committed, value: res.snapshot.val() }; },
    now: () => Date.now() + offset,
    onConnection: cb => D.onValue(D.ref(db, '.info/connected'), s => cb(!!s.val())),
    onUser: cb => A.onAuthStateChanged(auth, u => cb(toUser(u))),
    authError: () => authErr,
    async signInGoogle() {
      const p = new A.GoogleAuthProvider(); p.setCustomParameters({ hd: HOST_DOMAIN, prompt: 'select_account' });
      try { await A.signInWithPopup(auth, p); }
      catch (e) { if (/popup-blocked|operation-not-supported|web-storage/.test(e.code || '')) return A.signInWithRedirect(auth, p); throw e; }
    },
    signOut: () => A.signOut(auth)
  });
}

/* Demo mode: the same calls, kept in this browser's storage and shared between its tabs. */
function demo({ anon = true } = {}) {
  const KEY = 'bh-quiz-demo', HKEY = 'bh-demo-host';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  let tree = load();
  const subs = new Set(), userSubs = new Set();
  let pid = null;
  try { pid = sessionStorage.getItem('bh-quiz-uid'); } catch {}
  if (!pid) { pid = 'u' + Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('bh-quiz-uid', pid); } catch {} }
  let host = null; if (!anon) { try { host = JSON.parse(localStorage.getItem(HKEY)); } catch {} }
  const user = () => anon ? { uid: pid, email: '', name: 'Player', anonymous: true, verified: false } : host;
  const parts = p => String(p || '').split('/').filter(Boolean);
  const at = (t, p) => parts(p).reduce((o, k) => (o == null ? undefined : o[k]), t);
  const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  const resolve = v => (v == null ? null : JSON.parse(JSON.stringify(v, (k, x) => (x && x['.sv'] === 'timestamp' ? Date.now() : x))));
  const strict = (v, at) => { if (v === undefined) throw new Error('Firebase would refuse undefined at ' + at); if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) strict(x, at + '/' + k); };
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
  return build({
    demo: true, uid: () => user()?.uid || null, user,
    on(p, cb) { const s = { p, cb }; subs.add(s); setTimeout(() => subs.has(s) && cb(clone(at(tree, p)))); return () => subs.delete(s); },
    async get(p) { return clone(at(tree, p)); },
    async set(p, v) {
      if (/(^|\/)answers\/[^/]+\/[^/]+$/.test(p) && at(tree, p) != null) throw new Error('already answered');
      strict(v, p); put(p, resolve(v)); commit();
    },
    async update(p, obj) { strict(obj, p); for (const [k, v] of Object.entries(obj)) put((p ? p + '/' : '') + k, resolve(v)); commit(); },
    async remove(p) { put(p, null); commit(); },
    async txn(p, fn) { const nv = fn(clone(at(tree, p))); if (nv === undefined) return { committed: false, value: clone(at(tree, p)) }; put(p, resolve(nv)); commit(); return { committed: true, value: clone(at(tree, p)) }; },
    now: () => Date.now(),
    onConnection: cb => cb(true),
    onError: () => {},
    onUser(cb) { userSubs.add(cb); setTimeout(() => cb(user())); return () => userSubs.delete(cb); },
    authError: () => null,
    async signInGoogle() {
      host = { uid: 'h' + Math.random().toString(36).slice(2, 9), email: 'natasha.mwale@' + HOST_DOMAIN, name: 'Natasha Mwale (demo)', photo: '', anonymous: false, verified: true };
      try { localStorage.setItem(HKEY, JSON.stringify(host)); } catch {}
      for (const cb of userSubs) cb(host);
    },
    async signOut() { host = null; try { localStorage.removeItem(HKEY); } catch {} for (const cb of userSubs) cb(null); }
  });
}

// Pictures are shrunk on this computer to a small JPEG (longest side 900px) and saved with the question.
export function shrinkImage(file) {
  return new Promise((ok, bad) => {
    if (!/^image\//.test(file.type)) return bad(new Error('not an image'));
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      let side = 900, out = '';
      for (let tries = 0; tries < 4; tries++) {
        const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k));
        const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
        out = cv.toDataURL('image/jpeg', 0.78); if (out.length < 280000) break; side = Math.round(side * 0.75);
      }
      URL.revokeObjectURL(url); out.length < 400000 ? ok(out) : bad(new Error('too big'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); bad(new Error('unreadable')); };
    img.src = url;
  });
}

/** An in-memory database for the preview: same calls as the real one, nothing leaves this page, nothing is saved. */
export function sandbox() {
  let tree = {};
  const subs = new Set();
  const parts = p => String(p || '').split('/').filter(Boolean);
  const at = (p) => { let o = tree; for (const k of parts(p)) { if (o == null || typeof o !== 'object') return null; o = o[k]; } return o === undefined ? null : o; };
  const resolve = v => (v == null ? null : JSON.parse(JSON.stringify(v, (k, x) => (x && x['.sv'] === 'timestamp' ? Date.now() : x))));
  const put = (p, v) => {
    const ks = parts(p); if (!ks.length) { tree = v || {}; return; }
    let o = tree; for (const k of ks.slice(0, -1)) { if (typeof o[k] !== 'object' || o[k] === null) o[k] = {}; o = o[k]; }
    if (v == null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = v;
  };
  let queued = false;
  const notify = () => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; for (const s of [...subs]) { const v = JSON.stringify(at(s.p)); if (v !== s.last) { s.last = v; s.cb(v === undefined ? null : JSON.parse(v ?? 'null')); } } }); };
  const core = uid => ({
    demo: false, uid: () => uid, user: () => null,
    on(p, cb) { const s = { p, cb, last: JSON.stringify(at(p)) }; subs.add(s); queueMicrotask(() => cb(JSON.parse(s.last ?? 'null'))); return () => subs.delete(s); },
    async get(p) { return JSON.parse(JSON.stringify(at(p))); },
    async set(p, v) { put(p, resolve(v)); notify(); },
    async update(p, obj) { for (const [k, v] of Object.entries(obj)) put((p ? p + '/' : '') + k, resolve(v)); notify(); },
    async remove(p) { put(p, null); notify(); },
    async txn(p, fn) { const v = fn(JSON.parse(JSON.stringify(at(p)))); if (v === undefined) return { committed: false, value: at(p) }; put(p, resolve(v)); notify(); return { committed: true, value: v }; },
    now: () => Date.now(), onConnection: cb => cb(true), onError: () => {}, onUser: () => {}, signInGoogle: async () => {}, signOut: async () => {}, authError: () => null
  });
  return { as: uid => build(core(uid)), load(t) { tree = JSON.parse(JSON.stringify(t || {})); notify(); }, peek: p => at(p) };
}
