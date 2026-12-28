// BH Fun host pages: Google sign-in, the shared games library, new game, history, and starting a room.
// The question editor and the big screen are host.js, opened for one saved game (edit) or one room (run).
import { esc, TS, LETTERS, HOST_DOMAIN, isHostUser, newId, standings, placeLabel, plural, cleanQ, problems, toArr } from './core.js';
import { applyGame } from './theme.js';
import { loader } from './loader.js';
import * as Ideas from './ideas.js';
import { hostPref, setHost, applyHost, screenPref, SUN, MOON, svg } from './theme.js';
import { RTYPES, TYPE_KEYS, PARTY_KEYS, cleanRound, icon as ricon, readyRounds, prompt, tally, tallyPeople, choices, isChoice, pct, closeEnough } from './rounds.js';

const ROOM_HOURS = 12;
const EYE = 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6', SEND = 'M4 12l16-8-6 16-2.5-6.5z';
const people = n => `${n} ${n === 1 ? 'person' : 'people'}`;
const TYPES = [['quiz', 'Quiz', 'Questions with right answers, a timer and a podium', true],
  ...TYPE_KEYS.map(k => [k, RTYPES[k].label, RTYPES[k].blurb, true]), ['mix', 'Mix round types', 'Polls, clouds, scales and more in one game', true]];
const PARTY = PARTY_KEYS.map(k => [k, RTYPES[k].label, RTYPES[k].blurb, true]);
const kindLabel = k => k === 'quiz' ? 'Quiz' : k === 'mix' ? 'Mixed rounds' : RTYPES[k]?.label || 'Rounds';
const ICON = {
  search: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14M20 20l-4-4', plus: 'M12 5v14M5 12h14', play: 'M7 5l12 7-12 7z', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  copy: 'M8 8h11v11H8zM5 16V5h11', trash: 'M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13', dl: 'M12 4v11M7 10l5 5 5-5M5 20h14', quiz: 'M9 12l2 2 4-4M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18'
};
const ic = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
const fmtDate = t => t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const fmtShort = t => t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
const TONES = ['a0', 'a1', 'a2', 'a3', 'a4'];
const av = (n, cls = '') => `<span class="av ${TONES[[...String(n)].reduce((a, c) => a + c.charCodeAt(0), 0) % 5]} ${cls}" aria-hidden="true">${esc(initials(n))}</span>`;

export function start(api, root, ui = {}) {
  const $ = s => root.querySelector(s);
  let me = null, games = {}, sessions = {}, gotGames = false, gotSessions = false, filter = 'all', search = '', year = 'all', histF = { year: 'all', month: 'all', type: 'all', host: 'all', limit: 20 }, started = false, liveWatch = null, newType = 'quiz', newName = '', ideas = {}, votes = {}, isManager = false;
  const istate = {};
  const ictx = () => ({ api, me, ideas, votes, isManager, state: istate, shell, root, toast: m => toast(m) });
  document.body.classList.add('lt');

  const route = () => { const parts = location.hash.replace(/^#host\/?/, '').split('/').filter(Boolean); return { page: parts[0] || 'games', id: parts[1] || '', sub: parts[2] || '' }; };
  const go = h => { if (location.hash !== h) location.hash = h; else render(); };
  const reloadTo = h => { location.hash = h; location.reload(); };

  /* ---------- sign-in ---------- */
  let signMsg = '';
  api.onUser(u => {
    const was = me?.uid;
    me = isHostUser(u) ? u : null;
    if (u && !u.anonymous && !me) { signMsg = `Only @${HOST_DOMAIN} Google accounts can host. You signed in as ${u.email}.`; api.signOut().catch(() => {}); return signIn(signMsg); }
    if (!me) return signIn(signMsg || errText(api.authError()));
    signMsg = '';
    if (was === me.uid && started) return;
    boot();
  });
  const errText = e => !e ? '' : /popup-closed|cancelled-popup/.test(e.code || '') ? '' : /unauthorized-domain/.test(e.code || '') ? 'This web address is not allowed to sign in yet. Add it under Authentication › Settings › Authorised domains in Firebase.' : "Couldn't sign you in. Try again.";

  function signIn(msg = '') {
    started = false;
    root.innerHTML = `<div class="lt-sign"><section class="lt-show"><img src="logo-white.png" alt="BongoHive" class="logo"><div><h1>Icebreakers that get the <em>whole room</em> talking.</h1>
      <p>Quizzes and party games for BongoHive meetings and events. Everyone plays on their phone.</p></div></section>
      <section class="lt-signbox"><div><h2>Sign in to host</h2><p class="mut">Use your BongoHive Google account to create, save and run games.</p>
      <button type="button" class="lt-google" id="gBtn"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" fill="#4285F4"/><path d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" fill="#34A853"/><path d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1A10 10 0 0 0 2 12c0 1.6.4 3.1 1.1 4.6z" fill="#FBBC05"/><path d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 6 12 6z" fill="#EA4335"/></svg>Continue with Google</button>
      <p class="mut small">Only @${HOST_DOMAIN} accounts can host.</p><p class="lt-err" role="alert" id="sErr">${esc(msg)}</p>
      <div class="lt-note"><b>Joining a game?</b><span>You don't need to sign in. Scan the QR code on the screen, or open <a href="./">${esc(location.host || 'the main page')}</a> and enter the room code.</span></div></div></section></div>`;
    $('#gBtn').onclick = async () => {
      $('#sErr').textContent = ''; signMsg = '';
      try { await api.signInGoogle(); } catch (e) { console.warn(e); $('#sErr').textContent = errText(e); }
    };
  }

  /* ---------- after sign-in ---------- */
  function boot() {
    started = true;
    const r = route();
    if (r.page === 'edit') return openEditor(r.id);
    if (r.page === 'run') return startRoom(r.id);
    if (r.page === 'live') return openRoom(r.id);
    if (r.page === 'preview') return openPreview(r.id);
    api.on('games', v => { games = v || {}; gotGames = true; render(); });
    api.on('sessions', v => { sessions = v || {}; gotSessions = true; render(); });
    // Game ideas: if the database rules haven't been updated yet, these reads fail quietly and the Ideas page is just empty.
    api.on('ideas', v => { ideas = v || {}; if (['ideas', 'new', 'games', ''].includes(route().page)) render(); });
    api.on('ideaVotes', v => { votes = v || {}; if (route().page === 'ideas') render(); });
    if (api.demo) isManager = true;
    else api.get('managers/' + Ideas.emailKey(me.email)).then(v => { isManager = v === true; if (route().page === 'ideas') render(); }).catch(() => {});
    window.addEventListener('hashchange', () => { const p = route().page; if (['edit', 'run', 'live', 'preview'].includes(p)) location.reload(); else render(); });
    render();
  }

  const nav = active => `<header class="lt-nav"><img src="logo-dark.png" alt="BongoHive" class="lt-logo"><b class="lt-brand">BH Fun</b>
    <nav><a href="#host" ${active === 'games' ? 'aria-current="page"' : ''}>Games</a><a href="#host/history" ${active === 'history' ? 'aria-current="page"' : ''}>History</a><a href="#host/ideas" ${active === 'ideas' ? 'aria-current="page"' : ''}>Ideas</a></nav>
    <div class="lt-who">${topButtons()}</div></header>`;
  const shell = (active, main) => { root.innerHTML = `<div class="lt-app">${api.demo ? '<div class="banner">Demo mode: everything is saved in this browser only.</div>' : ''}${nav(active)}<main class="lt-main">${main}</main></div>`; bindTop(); };

  /* ---------- top bar: help, light/dark, profile ---------- */
  const photoOf = (u, size = 34) => u?.photo ? `<img class="lt-photo" src="${esc(u.photo)}" alt="" referrerpolicy="no-referrer" style="width:${size}px;height:${size}px" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'av',textContent:'${esc(initials(u.name))}'}))">` : av(u?.name || '?');
  const QM = 'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18';
  const topButtons = () => `<button type="button" class="lt-ib" id="helpBtn" title="How BH Fun works" aria-label="How BH Fun works">${svg(QM, 19)}</button>
    <span class="lt-rel"><button type="button" class="lt-ib" id="thmBtn" aria-haspopup="menu" aria-expanded="false" title="Light or dark">${svg(document.body.classList.contains('dk') ? SUN : MOON, 18)}</button></span>
    <span class="lt-rel"><button type="button" class="lt-me" id="meBtn" aria-haspopup="menu" aria-expanded="false">${esc(me.name)}${photoOf(me)}${svg('M6 9l6 6 6-6', 16)}</button></span>`;
  function closeMenus() { root.querySelectorAll('.lt-menu').forEach(m => m.remove()); root.querySelectorAll('[aria-expanded=true]').forEach(b => b.setAttribute('aria-expanded', 'false')); }
  function menu(btn, html, bind) {
    const open = btn.getAttribute('aria-expanded') === 'true'; closeMenus(); if (open) return;
    btn.setAttribute('aria-expanded', 'true');
    const m = document.createElement('div'); m.className = 'lt-menu'; m.setAttribute('role', 'menu'); m.innerHTML = html; btn.parentElement.appendChild(m); bind(m);
    setTimeout(() => document.addEventListener('click', function off(e) { if (!m.contains(e.target) && e.target !== btn) { closeMenus(); document.removeEventListener('click', off); } }), 0);
  }
  function bindTop() {
    $('#helpBtn')?.addEventListener('click', openHelp);
    $('#thmBtn')?.addEventListener('click', e => menu(e.currentTarget, `<span class="mh">Appearance</span>${[['light', SUN, 'Light'], ['dark', MOON, 'Dark'], ['system', 'M4 5h16v11H4zM9 20h6M12 16v4', 'Match my device']].map(([k, ic2, t]) => `<button type="button" role="menuitemradio" aria-checked="${hostPref() === k}" data-th="${k}">${svg(ic2, 17)}${t}<span class="ck">${hostPref() === k ? '✓' : ''}</span></button>`).join('')}`,
      m => m.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { setHost(b.dataset.th); closeMenus(); render(); })));
    $('#meBtn')?.addEventListener('click', e => menu(e.currentTarget, `<span class="mh">${esc(me.email)}</span><button type="button" role="menuitem" id="outBtn">${svg('M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10', 17)}Sign out</button>`, m => { m.querySelector('#outBtn').onclick = () => api.signOut(); }));
  }

  function render() {
    if (!me || !started) return;
    const r = route();
    if (r.page === 'history') return renderHistory(r.id);
    if (r.page === 'game') return renderGame(r.id, r.sub);
    if (r.page === 'new') return renderNew();
    if (r.page === 'ideas') return r.id ? Ideas.renderOne(ictx(), r.id) : Ideas.renderList(ictx());
    if (r.page === 'suggest') return Ideas.renderSuggest(ictx());
    renderGames();
  }

  /* ---------- games library ---------- */
  const body = g => g.meta?.type === 'rounds' ? g.deck : g.quiz;
  const gameList = () => Object.entries(games).filter(([, g]) => g && g.meta).map(([id, g]) => {
    const isR = g.meta.type === 'rounds', b = body(g) || {};
    return { id, ...g, isR, kind: isR ? b.kind || 'mix' : 'quiz', title: String(b.title || 'Untitled game'), updatedAt: b.updatedAt, qn: isR ? toArr(b.rounds).length : toArr(b.questions).length, ready: isR ? readyRounds(b.rounds).length === toArr(b.rounds).length : true };
  });
  const playsOf = id => Object.values(sessions).filter(s => s && s.gameId === id).sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0));
  const isPublished = g => (g.meta?.status || 'published') === 'published';   // games made before drafts existed count as published
  const statusOf = g => !isPublished(g) ? 'draft' : playsOf(g.id).length ? 'played' : 'pub';
  const ST = { draft: 'Draft', pub: 'Published', played: 'Played' };
  const stPill = k => `<span class="st ${k}">${ST[k]}</span>`;
  const RERUN = 'M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4';
  const rerunBtn = (attrs = 'data-act="run"', cls = 'lt-btn sm') => `<span class="tip"><button type="button" class="${cls}" ${attrs}>${svg(RERUN, 16)}Rerun</button><span class="tipb" role="tooltip"><b>Rerun this game</b><br>Starts a fresh session with the same rounds. The results from earlier runs stay saved in this game's history.</span></span>`;
  function renderGames() {
    if (!gotGames) return shell('games', loader('Loading games'));
    let list = gameList().filter(g => isPublished(g) || g.meta.ownerUid === me.uid).sort((a, b) => (b.updatedAt || b.meta.createdAt || 0) - (a.updatedAt || a.meta.createdAt || 0));
    const drafts = list.filter(g => !isPublished(g)).length;
    if (filter === 'mine') list = list.filter(g => g.meta.ownerUid === me.uid);
    if (filter === 'drafts') list = list.filter(g => !isPublished(g));
    const q = search.trim().toLowerCase();
    if (q) list = list.filter(g => (g.title + ' ' + (g.meta.ownerName || '')).toLowerCase().includes(q));
    const live = activeRoom();
    const cards = list.map(g => {
      const mine = g.meta.ownerUid === me.uid, plays = playsOf(g.id), last = plays[0], st = statusOf(g), ok = g.qn && g.ready;
      const meta = !g.qn ? `<span class="lt-warn">No ${g.isR ? 'rounds' : 'questions'} yet</span>` : plural(g.qn, g.isR ? 'round' : 'question') + (g.ready ? '' : ' · <span class="lt-warn">not finished</span>');
      const when = st === 'draft' ? 'not published yet' : plays.length ? `played ${plays.length === 1 ? 'once' : plays.length + ' times'}, last on ${fmtShort(last.endedAt)}` : 'ready, not played yet';
      let acts;
      if (!ok) acts = mine ? `<button type="button" class="lt-btn sm" data-act="edit">${ic('edit', 16)}Finish setting up</button>` : '';
      else if (st === 'draft') acts = `<button type="button" class="lt-btn ghost sm" data-act="preview">${svg(EYE, 16)}Preview</button><button type="button" class="lt-btn sm" data-act="publish">${svg(SEND, 16)}Publish</button>`;
      else acts = (st === 'played' ? rerunBtn() + `<button type="button" class="lt-btn ghost sm" data-act="results">${svg('M5 20V11M12 20V4M19 20v-6', 16)}Results</button>` : `<button type="button" class="lt-btn sm" data-act="run">${ic('play', 16)}Run</button><button type="button" class="lt-btn ghost sm" data-act="preview">${svg(EYE, 16)}Preview</button>`);
      if (ok && mine) acts += `<button type="button" class="lt-btn ghost sm" data-act="edit">${ic('edit', 16)}Edit</button>`;
      acts += `<button type="button" class="lt-btn ghost sm" data-act="dup">${ic('copy', 16)}Duplicate</button>`;
      if (mine) acts += `<button type="button" class="lt-btn ghost sm danger" data-act="del" aria-label="Delete ${esc(g.title)}">${ic('trash', 16)}</button>`;
      return `<article class="lt-card" data-id="${esc(g.id)}" tabindex="0" aria-label="Open ${esc(g.title)}"><h3><span>${esc(g.title)}</span>${stPill(st)}</h3>
        <p class="mut">${meta} · by ${mine ? 'you' : esc(g.meta.ownerName || 'a colleague')} · ${when}</p>
        <div><span class="chip-t ${g.isR ? 'rounds' : 'quiz'}">${ricon(g.kind, 15)}${esc(kindLabel(g.kind))}</span></div>
        <div class="lt-cardf"><div class="lt-acts">${acts}</div></div></article>`;
    }).join('');
    const key = `<div class="lt-key"><span>${stPill('draft')}only you can see it</span><span>${stPill('pub')}ready to run</span><span>${stPill('played')}has been run at least once</span></div>`;
    shell('games', `${Ideas.notice(ictx())}${live ? `<div class="lt-live"><span><b>Game running:</b> ${esc(live.title)} · room ${esc(live.code)}</span><a class="lt-btn sm" href="#host/live/${esc(live.code)}">Back to the big screen</a></div>` : ''}
      <div class="lt-head"><div><h1>Games</h1><p class="mut">Build a game, preview it, publish it, then run it on the day. Anyone at BongoHive can run a published game.</p></div>
      <a class="lt-btn" href="#host/new">${ic('plus')}New game</a></div>
      <div class="lt-tools"><div class="lt-seg" role="group" aria-label="Show"><button type="button" data-f="all" aria-pressed="${filter === 'all'}">All games</button><button type="button" data-f="mine" aria-pressed="${filter === 'mine'}">My games</button><button type="button" data-f="drafts" aria-pressed="${filter === 'drafts'}">My drafts${drafts ? ` (${drafts})` : ''}</button></div>
      <label class="lt-search">${ic('search')}<input id="q" type="search" placeholder="Search games" value="${esc(search)}" aria-label="Search games"></label></div>
      ${key}<div id="legacy"></div>
      ${list.length ? `<div class="lt-grid">${cards}</div>` : `<div class="lt-empty"><b>${q || filter !== 'all' ? 'No games match.' : 'No games yet.'}</b><span class="mut">${q || filter !== 'all' ? 'Try another search, or show all games.' : 'Create the first one. It takes a minute. Not sure where to start? Press the ? at the top.'}</span>${q || filter !== 'all' ? '' : `<a class="lt-btn" href="#host/new">${ic('plus')}New game</a>`}</div>`}`);
    Ideas.bindNotice(root);
    root.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; renderGames(); });
    const qi = $('#q'); qi.oninput = () => { search = qi.value; const pos = qi.selectionStart; renderGames(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); };
    const grid = root.querySelector('.lt-grid');
    grid?.addEventListener('click', onCard);
    grid?.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.lt-card')) go('#host/game/' + e.target.dataset.id); });
    legacyOffer();
  }
  let armed = null;
  async function onCard(e) {
    const b = e.target.closest('button[data-act]');
    if (!b) { const c = e.target.closest('.lt-card'); if (c && !e.target.closest('a,.tip')) go('#host/game/' + c.dataset.id); return; }
    const id = b.closest('[data-id]').dataset.id, g = games[id], act = b.dataset.act;
    if (act === 'run') return reloadTo('#host/run/' + id);
    if (act === 'preview') return reloadTo('#host/preview/' + id);
    if (act === 'results') return go('#host/game/' + id);
    if (act === 'publish') return publish(id);
    if (act === 'edit') return reloadTo('#host/edit/' + id);
    if (act === 'dup') {
      b.disabled = true;
      const nid = newId(), isR = g.meta.type === 'rounds', src = body(g) || {}, copy = { ...src, title: String(src.title || 'Untitled game').slice(0, 52) + ' (copy)', updatedAt: TS };
      try { await api.set('games/' + nid, { meta: { ownerUid: me.uid, ownerName: me.name, ownerEmail: me.email, type: isR ? 'rounds' : 'quiz', status: 'draft', createdAt: TS, copiedFrom: id }, [isR ? 'deck' : 'quiz']: copy }); reloadTo('#host/edit/' + nid); }
      catch (err) { console.warn(err); b.disabled = false; alertBar("Couldn't duplicate that game. Try again."); }
      return;
    }
    if (act === 'del') {
      if (armed !== b) { armed = b; b.innerHTML = 'Tap again to delete'; setTimeout(() => { if (armed === b) { armed = null; b.innerHTML = ic('trash', 16); } }, 3000); return; }
      try { await api.remove('games/' + id); } catch { alertBar("Couldn't delete that game."); }
    }
  }
  function alertBar(t) { let el = $('#lt-alert'); if (!el) { el = document.createElement('div'); el.id = 'lt-alert'; el.className = 'lt-alert'; el.setAttribute('role', 'alert'); root.querySelector('.lt-main')?.prepend(el); } el.textContent = t; }

  // The quiz from before BH Fun (stored at /quiz). Offer to save it as a game once.
  let legacyChecked = false, legacyQuiz = null;
  async function legacyOffer() {
    if (!legacyChecked) { legacyChecked = true; try { legacyQuiz = await api.get('quiz'); } catch { legacyQuiz = null; } }
    const slot = $('#legacy'); if (!slot || !legacyQuiz || !toArr(legacyQuiz.questions).length) return;
    if (gameList().some(g => g.meta.importedLegacy)) return;
    slot.innerHTML = `<div class="lt-live"><span><b>Your earlier quiz is still here:</b> ${esc(legacyQuiz.title || 'BongoHive quiz')}, ${plural(toArr(legacyQuiz.questions).length, 'question')}. Save it as a game so you can run it again.</span><button type="button" class="lt-btn sm" id="impBtn">Save as a game</button></div>`;
    $('#impBtn').onclick = async () => {
      const id = newId();
      try { await api.set('games/' + id, { meta: { ownerUid: me.uid, ownerName: me.name, ownerEmail: me.email, type: 'quiz', createdAt: TS, importedLegacy: true }, quiz: { ...legacyQuiz, updatedAt: TS } }); }
      catch { alertBar("Couldn't save the earlier quiz."); }
    };
  }

  /* ---------- new game ---------- */
  function renderNew() {
    const sg = Ideas.strip(ictx());
    const tile = ([k, n, d, on]) => `<button type="button" class="lt-type ${on ? '' : 'soon'}" ${on ? `data-t="${k}" aria-pressed="${newType === k}"` : 'disabled'}><span class="lt-ti">${ricon(k === 'quiz' ? 'quiz' : k, 20)}</span><b>${esc(n)}</b><span class="mut small">${esc(d)}</span>${on ? '' : '<span class="soon-tag">Coming soon</span>'}</button>`;
    shell('games', `<a href="#host" class="lt-back">← Games</a><div class="lt-head"><div><h1>New game</h1><p class="mut">Name your game, pick a type, then add your questions or rounds.</p></div></div>
      <form id="newF" class="lt-newf"><label for="gname"><b>Game name</b></label><input id="gname" maxlength="60" required placeholder="e.g. Consult team icebreaker" autocomplete="off" value="${esc(newName)}">
      <span class="mut small">Shown on the big screen and on everyone's phone. You can change it later.</span>
      <b style="margin-top:12px">Game type</b><div class="lt-types">${TYPES.map(tile).join('')}</div>
      <span class="mut small">${newType === 'mix' ? 'A mixed game can have any round type or party game, in any order.' : RTYPES[newType]?.party ? `Add as many ${esc(RTYPES[newType].label)} rounds as you like.` : newType === 'quiz' ? 'A quiz has right answers, points and a winners podium.' : `Every round in this game will be ${esc(RTYPES[newType]?.label || '')}. Pick “Mix round types” to combine them.`}</span>
      <b style="margin-top:12px">Party games</b><div class="lt-types">${PARTY.map(tile).join('')}${sg.tile}</div>${sg.row}
      <p class="lt-err" id="nErr" role="alert"></p><div><button type="submit" class="lt-btn">${ic('plus')}${newType === 'quiz' ? 'Create and add questions' : 'Create and add rounds'}</button></div></form>`);
    const gn = $('#gname'); gn.focus(); gn.setSelectionRange(gn.value.length, gn.value.length);
    gn.oninput = () => { newName = gn.value; };
    root.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { newType = b.dataset.t; renderNew(); });
    $('#newF').onsubmit = async e => {
      e.preventDefault();
      const title = gn.value.trim().replace(/\s+/g, ' ').slice(0, 60); if (!title) return;
      const id = newId(); e.submitter && (e.submitter.disabled = true);
      const meta = { ownerUid: me.uid, ownerName: me.name, ownerEmail: me.email, type: newType === 'quiz' ? 'quiz' : 'rounds', status: 'draft', createdAt: TS };
      const data = newType === 'quiz' ? { meta, quiz: { title, description: '', questions: [], tiebreakers: [], seconds: 30, updatedAt: TS } } : { meta, deck: { title, description: '', kind: newType, rounds: newType === 'mix' ? [] : [cleanRound({ ...RTYPES[newType].blank(), seconds: RTYPES[newType].seconds })], updatedAt: TS } };
      try { await api.set('games/' + id, data); newName = ''; reloadTo('#host/edit/' + id); }
      catch (err) { console.warn(err); $('#nErr').textContent = "Couldn't create the game. Check your connection and try again."; if (e.submitter) e.submitter.disabled = false; }
    };
  }

  /* ---------- publishing ---------- */
  function toast(msg, action, fn) {
    document.querySelector('.lt-toast')?.remove();
    const t = document.createElement('div'); t.className = 'lt-toast'; t.setAttribute('role', 'status');
    t.innerHTML = `<span class="ok">${svg('M4 12.5 9.5 18 20 6', 18, '#1F1A12', 2.6)}</span><span>${esc(msg)}</span>${action ? `<button type="button" class="run">${svg('M7 5l12 7-12 7z', 15, '#1F1A12')}${esc(action)}</button>` : ''}<button type="button" class="x" aria-label="Close">✕</button>`;
    document.body.appendChild(t);
    t.querySelector('.run')?.addEventListener('click', fn);
    t.querySelector('.x').onclick = () => t.remove();
    setTimeout(() => t.remove(), 12000);
  }
  async function publish(gid) {
    let g = games[gid]; try { g = await api.get('games/' + gid) || g; } catch {}
    if (!g?.meta) return;
    const isR = g.meta.type === 'rounds', b = body(g) || {}, all = isR ? toArr(b.rounds) : toArr(b.questions), ok = isR ? readyRounds(b.rounds).length : toArr(b.questions).map(cleanQ).filter(q => !problems(q).length).length;
    const unit = isR ? 'round' : 'question', good = all.length && ok === all.length;
    const m = document.createElement('div'); m.className = 'lt-modal';
    m.innerHTML = `<div class="lt-dlg" role="dialog" aria-modal="true" aria-labelledby="pubH"><h2 id="pubH">Publish “${esc(b.title || 'Untitled game')}”?</h2>
      <p>It appears under Games for everyone at BongoHive, ready to run on the day. You can still edit it after publishing.</p>
      <div class="lt-chk">${good ? `<span>✓ ${plural(all.length, unit)}, all finished</span>` : `<span class="bad">✕ ${all.length ? `${plural(all.length - ok, unit)} not finished yet` : `No ${unit}s yet`}</span>`}
        <span style="opacity:.8">Tip: press Preview first to see the big screen and a phone.</span></div>
      <div class="acts"><button type="button" class="no" id="pNo">Not yet</button><button type="button" class="go" id="pGo" ${good ? '' : 'disabled style="opacity:.5"'}>${svg(SEND, 17)}Publish</button></div></div>`;
    document.body.appendChild(m);
    const close = () => m.remove();
    m.querySelector('#pNo').onclick = close; m.onclick = e => { if (e.target === m) close(); };
    m.querySelector('#pGo').focus();
    m.querySelector('#pGo').onclick = async () => {
      try { await api.update(`games/${gid}/meta`, { status: 'published', publishedAt: TS }); close(); toast('Published. Run it now, or any time from Games.', 'Run now', () => reloadTo('#host/run/' + gid)); }
      catch (e) { console.warn(e); m.querySelector('.lt-chk').insertAdjacentHTML('beforeend', '<span class="bad">Couldn\'t publish. Check your connection and try again.</span>'); }
    };
  }

  /* ---------- help guide and the 1-minute demo ---------- */
  function openHelp() {
    const steps = [['Create a game', 'Press <b>New game</b>, name it and pick a type: a quiz, one kind of round, a party game, or a mix.'],
      ['Add your rounds', 'Fill in each round. Use <b>+ Add another round</b>, or tap a type on the right.'],
      ['Preview it', 'See the big screen and a phone side by side, with pretend players. Nothing is saved.'],
      ['Publish', 'Published games show under Games for everyone at BongoHive. Do this days before if you like.'],
      ['Run it on the day', 'Press <b>Run</b> on a big screen. People scan the QR code, or type the room code and their name.'],
      ['See the results', 'Open the game to see every run, or go to <b>History</b>. <b>Rerun</b> starts a fresh session and keeps the old results.']];
    const tips = ['Want a game we don\'t have? Suggest it under <b>Ideas</b>, and vote for the ideas you\'d play.', 'Players never sign in. A team can join as one player using its team name.', 'Testing on your own? Every game can start with just one player.', 'Switch light or dark with the sun/moon button. The big screen has its own switch.', 'Drafts are only visible to you until you publish them.'];
    const d = document.createElement('div'); d.className = 'lt-drawer';
    d.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="hlpH"><header><span style="color:var(--lgoldT)">${svg(QM, 24)}</span><b id="hlpH">How BH Fun works</b><button type="button" aria-label="Close">✕</button></header>
      <div class="lt-steps">${steps.map(([t, x], i) => `<div class="lt-step"><span>${i + 1}</span><div><b>${t}</b><p>${x}</p></div></div>`).join('')}
        <div class="lt-good"><b style="font:700 15px Ubuntu,sans-serif">Good to know</b><ul>${tips.map(t => `<li>${t}</li>`).join('')}</ul></div></div>
      <footer><button type="button" class="lt-btn" id="hNew">${ic('plus')}Create a game</button><button type="button" class="lt-btn ghost" id="hDemo">${ic('play', 16)}Watch a 1-minute demo</button></footer></div>`;
    document.body.appendChild(d);
    const close = () => { d.remove(); document.removeEventListener('keydown', esc1); };
    const esc1 = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc1);
    d.querySelector('header button').onclick = close; d.onclick = e => { if (e.target === d) close(); };
    d.querySelector('#hNew').onclick = () => { close(); go('#host/new'); };
    d.querySelector('#hDemo').onclick = () => { close(); import('./demo.js').then(m => m.play()); };
    d.querySelector('header button').focus();
  }

  /* ---------- one game: stats and every run ---------- */
  function renderGame(gid, sid) {
    if (!gotGames || !gotSessions) return shell('games', loader('Loading'));
    const g = gameList().find(x => x.id === gid);
    if (!g) return shell('games', `<a href="#host" class="lt-back">← Games</a><div class="lt-empty"><b>That game doesn't exist any more.</b></div>`);
    const mine = g.meta.ownerUid === me.uid, runs = playsOf(gid), st = statusOf(g), cur = runs.find(r => r.id === sid) || runs[0];
    const people = runs.reduce((n, r) => n + (r.playerCount || 0), 0), avg = runs.length ? Math.round(people / runs.length) : 0;
    const mins = runs.filter(r => r.startedAt).map(r => (r.endedAt - r.startedAt) / 60000), avgMin = mins.length ? Math.round(mins.reduce((a, b) => a + b, 0) / mins.length) : 0;
    const tiles = [['Times played', runs.length, runs.length ? `since ${fmtShort(runs[runs.length - 1].endedAt)}` : 'not yet'], ['People who played', people, 'across all runs'], ['Average per run', runs.length ? plural(avg, 'player') : '–', avgMin ? `about ${plural(avgMin, 'minute')}` : ''], ['Last played', runs.length ? fmtShort(runs[0].endedAt) : '–', runs.length ? `by ${esc(runs[0].hostName || 'a host')}` : '']];
    const ok = g.qn && g.ready, play = ok ? (st === 'draft' ? (mine ? `<button type="button" class="lt-btn" id="gPub">${svg(SEND, 17)}Publish</button>` : '') : st === 'played' ? rerunBtn('id="gRun"', 'lt-btn') : `<button type="button" class="lt-btn" id="gRun">${ic('play')}Run</button>`) : '';
    const acts = `${ok ? `<button type="button" class="lt-btn ghost" id="gPrev">${svg(EYE, 17)}Preview</button>` : ''}${mine ? `<button type="button" class="lt-btn ghost" id="gEdit">${ic('edit')}Edit</button>` : ''}<button type="button" class="lt-btn ghost" id="gDup">${ic('copy')}Duplicate</button>${play}`;
    const runList = runs.map((r, i) => `<a class="gd-run ${cur && r.id === cur.id ? 'on' : ''}" href="#host/game/${esc(gid)}/${esc(r.id)}"><span style="display:flex;justify-content:space-between;gap:8px"><b>Run ${runs.length - i}</b><span class="mut small">${plural(r.playerCount || 0, 'player')}${r.startedAt ? ' · ' + plural(Math.max(1, Math.round((r.endedAt - r.startedAt) / 60000)), 'min') : ''}</span></span><span class="mut small">${fmtDate(r.endedAt)} · hosted by ${esc(r.hostName || 'a host')}</span></a>`).join('');
    shell('games', `<a href="#host" class="lt-back">← Games</a>
      <div class="lt-head"><div><h1 style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">${esc(g.title)} ${stPill(st)}</h1><p class="mut">${plural(g.qn, g.isR ? 'round' : 'question')} · ${esc(kindLabel(g.kind))} · made by ${mine ? 'you' : esc(g.meta.ownerName || 'a colleague')}${g.meta.publishedAt ? ` · published ${fmtDate(g.meta.publishedAt)}` : ''}</p></div><div class="lt-acts">${acts}</div></div>
      <div class="gd-tiles">${tiles.map(([l, v, d]) => `<div class="gd-tile"><span class="mut small">${l}</span><b>${v}</b><span class="mut small">${d}</span></div>`).join('')}</div>
      ${runs.length ? `<div class="gd-cols"><section class="lt-box"><h2>Every run</h2>${runList}<span class="mut small">Rerunning adds a new run here. Old runs are never erased.</span></section>
        <section class="lt-hdet" id="gdRun">${detail(cur).replace(/<a class="lt-btn" href="#host\/run\/[^"]*">[\s\S]*?<\/a>/, '').replace('<h1>', '<h2 style="font:700 22px Ubuntu,sans-serif">').replace('</h1>', '</h2>')}</section></div>`
      : `<div class="lt-empty"><b>Not played yet</b><span class="mut">${st === 'draft' ? 'Publish this game, then press Run on the day.' : 'Press Run when you are ready. Every run shows up here with its results.'}</span></div>`}`);
    $('#gRun')?.addEventListener('click', () => reloadTo('#host/run/' + gid));
    $('#gPrev')?.addEventListener('click', () => reloadTo('#host/preview/' + gid));
    $('#gEdit')?.addEventListener('click', () => reloadTo('#host/edit/' + gid));
    $('#gPub')?.addEventListener('click', () => publish(gid));
    $('#gDup')?.addEventListener('click', e => { const fake = { target: e.currentTarget }; e.currentTarget.dataset.act = 'dup'; e.currentTarget.closest('.lt-acts').dataset.id = gid; onCard(fake); });
    $('#csvBtn')?.addEventListener('click', () => downloadCsv(cur));
  }

  /* ---------- preview ---------- */
  async function openPreview(gid) {
    root.innerHTML = loader('Opening the preview');
    let g = null; try { g = await api.get('games/' + gid); } catch {}
    if (!g?.meta) return notFound("That game doesn't exist any more.");
    const mod = await import('./preview.js');
    mod.start(root, { game: g, gid, me, mine: g.meta.ownerUid === me.uid, onBack: () => reloadTo(g.meta.ownerUid === me.uid ? '#host/edit/' + gid : '#host/game/' + gid), onPublish: () => publish(gid), topButtons, bindTop });
  }

  /* ---------- history ---------- */
  // History: filters that stay useful after years of games, sessions grouped by month, 20 at a time.
  function sessCat(s) { if (s.kind !== 'rounds') return 'quiz'; return toArr(s.rounds).some(r => RTYPES[r.type]?.party) ? 'party' : 'rounds'; }
  function sessIcon(s) {
    if (s.kind !== 'rounds') return 'quiz';
    const ts = [...new Set(toArr(s.rounds).map(r => r.type))];
    return ts.length === 1 ? ts[0] : 'mix';
  }
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function renderHistory(sid) {
    if (!gotSessions) return shell('history', '<p class="mut">Loading history…</p>');
    const all = Object.entries(sessions).filter(([, s]) => s && s.endedAt).map(([id, s]) => ({ id, ...s })).sort((a, b) => b.endedAt - a.endedAt);
    const years = [...new Set(all.map(s => new Date(s.endedAt).getFullYear()))].sort((a, b) => b - a);
    const hosts = [...new Map(all.filter(s => s.hostName).map(s => [s.hostUid || s.hostName, s.hostName])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
    const hf = histF;
    if (hf.year !== 'all' && !years.includes(+hf.year)) hf.year = 'all';
    const q = search.trim().toLowerCase();
    const inYear = s => hf.year === 'all' || new Date(s.endedAt).getFullYear() === +hf.year;
    const list = all.filter(s => inYear(s)
      && (hf.month === 'all' || new Date(s.endedAt).getMonth() === +hf.month)
      && (hf.type === 'all' || sessCat(s) === hf.type)
      && (hf.host === 'all' || (hf.host === 'me' ? s.hostUid === me.uid : (s.hostUid || s.hostName) === hf.host))
      && (!q || (s.title + ' ' + (s.hostName || '')).toLowerCase().includes(q)));
    const shown = list.slice(0, hf.limit);
    const cur = all.find(s => s.id === sid) || list[0];
    const months = [...new Set(all.filter(inYear).map(s => new Date(s.endedAt).getMonth()))].sort((a, b) => a - b);
    const opt = (v, label, curV) => `<option value="${esc(String(v))}" ${String(curV) === String(v) ? 'selected' : ''}>${esc(label)}</option>`;
    const sel = (id, label, opts, v) => `<label class="lt-sel ${v !== 'all' ? 'on' : ''}"><span>${label}</span><select id="${id}">${opts}</select></label>`;
    const filtersOn = hf.year !== 'all' || hf.month !== 'all' || hf.type !== 'all' || hf.host !== 'all' || q;
    let lastKey = '', items = '';
    const count = {}; list.forEach(s => { const d = new Date(s.endedAt), key = d.getFullYear() + '-' + d.getMonth(); count[key] = (count[key] || 0) + 1; });
    for (const s of shown) {
      const d = new Date(s.endedAt), key = d.getFullYear() + '-' + d.getMonth();
      if (key !== lastKey) { items += `<div class="lt-mon"><b>${MONTHS[d.getMonth()]} ${d.getFullYear()}</b><span>${plural(count[key], 'session')}</span></div>`; lastKey = key; }
      items += `<a class="lt-sess ${cur && s.id === cur.id ? 'on' : ''}" href="#host/history/${esc(s.id)}"><span class="lt-si">${ricon(sessIcon(s), 17)}</span><span class="lt-st"><b>${esc(s.title)}</b><span class="mut small">${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · ${plural(s.playerCount || 0, 'player')}${s.hostName ? ' · ' + esc(s.hostName) : ''}</span></span></a>`;
    }
    const empty = all.length ? `<p class="mut">No sessions match these filters.${filtersOn ? ' <button type="button" class="lt-link" id="hClr2">Clear filters</button>' : ''}</p>` : '<p class="mut">No sessions yet. Every game you run is saved here when it ends.</p>';
    shell('history', `<div class="lt-hist"><aside class="lt-hlist"><div class="lt-hh"><h1>History</h1>${all.length ? `<span class="mut small">${plural(all.length, 'session')}${years.length ? ' since ' + years[years.length - 1] : ''}</span>` : ''}</div>
      <label class="lt-search">${ic('search')}<input id="q" type="search" placeholder="Search by game or host" value="${esc(search)}" aria-label="Search by game or host"></label>
      <div class="lt-filters">
        ${sel('fYear', 'Year', opt('all', 'All years', hf.year) + years.map(y => opt(y, String(y), hf.year)).join(''), hf.year)}
        ${sel('fMonth', 'Month', opt('all', 'All months', hf.month) + months.map(m => opt(m, MONTHS[m], hf.month)).join(''), hf.month)}
        ${sel('fType', 'Game type', opt('all', 'All types', hf.type) + opt('quiz', 'Quiz', hf.type) + opt('party', 'Party games', hf.type) + opt('rounds', 'Polls and other rounds', hf.type), hf.type)}
        ${sel('fHost', 'Hosted by', opt('all', 'Anyone', hf.host) + opt('me', 'Me', hf.host) + hosts.filter(([k]) => k !== me.uid).map(([k, n]) => opt(k, n, hf.host)).join(''), hf.host)}
      </div>
      <div class="lt-hcount"><span><b>${list.length}</b> <span class="mut">of ${plural(all.length, 'session')}</span></span>${filtersOn ? '<button type="button" class="lt-link" id="hClr">Clear filters</button>' : ''}</div>
      <div class="lt-scroll">${items || empty}${list.length > shown.length ? `<div class="lt-more"><button type="button" class="lt-btn ghost sm" id="hMore">Show ${Math.min(20, list.length - shown.length)} more</button></div>` : ''}</div></aside>
      <section class="lt-hdet">${cur ? detail(cur) : '<div class="lt-empty"><b>Nothing played yet</b><span class="mut">Run a game from the Games page. When it ends, its results show up here.</span></div>'}</section></div>`);
    const re = () => { hf.limit = 20; renderHistory(sid); };
    $('#fYear').onchange = e => { hf.year = e.target.value; hf.month = 'all'; re(); };
    $('#fMonth').onchange = e => { hf.month = e.target.value; re(); };
    $('#fType').onchange = e => { hf.type = e.target.value; re(); };
    $('#fHost').onchange = e => { hf.host = e.target.value; re(); };
    const clr = () => { Object.assign(hf, { year: 'all', month: 'all', type: 'all', host: 'all', limit: 20 }); search = ''; renderHistory(sid); };
    $('#hClr')?.addEventListener('click', clr); $('#hClr2')?.addEventListener('click', clr);
    $('#hMore')?.addEventListener('click', () => { hf.limit += 20; renderHistory(sid); });
    const qi = $('#q'); qi.oninput = () => { search = qi.value; hf.limit = 20; const pos = qi.selectionStart; renderHistory(sid); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); };
    $('#csvBtn')?.addEventListener('click', () => downloadCsv(cur));
  }
  function podium(top) {
    const order = [top.find(p => p.pos === 2) || top[1], top.find(p => p.pos === 1) || top[0], top.find(p => p.pos === 3) || top[2]].filter(Boolean);
    return `<div class="lt-pod">${order.map(p => `<div class="pod p${Math.min(p.pos, 3)}">${av(p.name, 'big')}<b>${esc(p.name)}</b><span class="mut small">${p.score} pts</span><div class="step">${esc(placeLabel(p).replace('Tied ', '='))}</div></div>`).join('')}</div>`;
  }
  function histHead(s, n, what) {
    const mins = s.startedAt ? Math.max(1, Math.round((s.endedAt - s.startedAt) / 60000)) : null, game = games[s.gameId];
    return `<div class="lt-head"><div><h1>${esc(s.title)}</h1><p class="mut">${fmtDate(s.endedAt)} · hosted by ${esc(s.hostName || 'a host')} · ${plural(s.playerCount || 0, 'player')}${mins ? ` · ${plural(mins, 'minute')}` : ''} · ${plural(n, what)}</p></div>
      <div class="lt-acts"><button type="button" class="lt-btn ghost" id="csvBtn">${ic('dl')}Download results</button>${game ? `<a class="lt-btn" href="#host/game/${esc(s.gameId)}/${esc(s.id)}">Open game</a>` : ''}</div></div>`;
  }
  const hrow = (i, q, chip, count, body) => `<details class="hr"><summary><span class="hr-n">${i}</span><span class="hr-q">${q}</span>${chip}<span class="hr-c mut">${count}</span><span class="hr-o"></span></summary><div class="hr-b">${body}</div></details>`;
  function detail(s) {
    if (s.kind === 'rounds') return roundsDetail(s);
    const st = toArr(s.standings), qs = toArr(s.questions), top = st.filter(p => p.pos <= 3).slice(0, 3);
    const chip = `<span class="chip-t quiz">${ricon('quiz', 15)}Quiz</span>`;
    return `${histHead(s, qs.length, 'question')}
      ${top.length ? `<section class="lt-box"><h2>Quiz winners</h2>${podium(top)}</section>` : ''}
      <section class="lt-box hr-list">${qs.map((x, i) => hrow(i + 1, esc(x.q), chip, x.answered ? `${Math.round(100 * (x.right || 0) / x.answered)}% got it right` : 'no answers',
        `<p>Answer: <b>${esc(x.answer || '')}</b></p><p class="mut">${x.right || 0} of ${x.answered || 0} who answered got it right</p>`)).join('') || '<p class="mut">No questions were played.</p>'}</section>
      ${st.length ? `<details class="lt-box hr-all"><summary><h2>All players (${st.length})</h2><span class="hr-o"></span></summary><div class="lt-tscroll"><table class="lt-table"><thead><tr><th>Place</th><th>Name</th><th class="n">Points</th><th class="n">Right</th></tr></thead><tbody>
        ${st.map(p => `<tr><td>${esc(placeLabel(p))}</td><td>${esc(p.name)}</td><td class="n">${p.score}</td><td class="n">${p.correct || 0}</td></tr>`).join('')}</tbody></table></div></details>` : ''}`;
  }
  function roundsDetail(s) {
    const rs = toArr(s.rounds), pts = toArr(s.points);
    const body = r => {
      const rows = toArr(r.rows), max = Math.max(...rows.map(x => +x.n || 0), 1), bars = !['open', 'scale', 'who', 'ttl', 'thx', 'imp'].includes(r.type);
      return `${r.type === 'scale' ? `<p style="margin:0"><b style="font:700 32px Ubuntu,sans-serif;color:var(--lgoldT)">${r.avg ? (+r.avg).toFixed(1) : '–'}</b> <span class="mut">average out of ${r.max || 10}</span></p>` : ''}
        ${rows.length ? `<div class="h-rows">${rows.filter(x => r.type !== 'scale' || +x.n).map(x => `<div class="h-row ${!bars ? 'txt' : ''}"><span>${esc(x.l)}</span>${x.v ? `<span class="mut small">${esc(x.v)}</span>` : ''}${bars ? `<i style="width:${pct(+x.n || 0, max)}%"></i>` : ''}</div>`).join('')}</div>` : '<p class="mut" style="margin:0">No answers.</p>'}`;
    };
    const top = pts.slice(0, 3).map((x, i) => ({ name: x.name, score: x.p, pos: i + 1 }));
    return `${histHead(s, rs.length, 'round')}
      ${top.length ? `<section class="lt-box"><h2>Top scorers</h2>${podium(top)}</section>` : ''}
      <section class="lt-box hr-list">${rs.map((r, i) => hrow(i + 1, esc(r.q), `<span class="chip-t rounds">${ricon(r.type, 15)}${esc(RTYPES[r.type]?.label || 'Round')}</span>`, plural(r.answered || 0, 'answer'), body(r))).join('') || '<p class="mut">No rounds were played.</p>'}</section>
      ${pts.length > 3 ? `<details class="lt-box hr-all"><summary><h2>All points (${pts.length})</h2><span class="hr-o"></span></summary><div class="h-rows">${pts.map((x, i) => `<div class="h-row"><span><b>${i + 1}.</b> ${esc(x.name)}</span><span class="mut small">${x.p} pts</span><i style="width:${pct(x.p, pts[0].p)}%"></i></div>`).join('')}</div></details>` : ''}`;
  }
  function downloadCsv(s) {
    if (s.kind === 'rounds') {
      const pts = toArr(s.points), rows = pts.length ? [['Place', 'Name', 'Points'], ...pts.map((x, i) => [i + 1, x.name, x.p]), []] : [];
      rows.push(['Round', 'Type', 'Question', 'Answer', 'Result', 'Count']);
      toArr(s.rounds).forEach((r, i) => { const rr = toArr(r.rows); if (r.type === 'scale') rows.push([i + 1, RTYPES[r.type]?.label, r.q, 'Average', r.avg ? (+r.avg).toFixed(2) : '', r.answered || 0]); (rr.length ? rr : [{ l: '', v: '', n: 0 }]).forEach(x => rows.push([i + 1, RTYPES[r.type]?.label || r.type, r.q, x.l, x.v, x.n ?? ''])); });
      return saveCsv(s, rows);
    }
    const st = toArr(s.standings), qs = toArr(s.questions);
    const cell = v => { const t = String(v ?? ''); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    const rows = [['Place', 'Name', 'Points', 'Right answers', ...qs.map((x, i) => `Q${i + 1}: ${x.q}`)]];
    for (const p of st) rows.push([placeLabel(p), p.name, p.score, p.correct || 0, ...String(p.picks || '').split(',')]);
    rows.push([]); rows.push(['Question', 'Right answer', 'Answered', 'Got it right']);
    qs.forEach((x, i) => rows.push([`Q${i + 1}: ${x.q}`, x.answer, x.answered || 0, x.right || 0]));
    saveCsv(s, rows);
  }
  function saveCsv(s, rows) {
    const cell = v => { const t = String(v ?? ''); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    const blob = new Blob(['﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `${String(s.title).replace(/[^\w\- ]+/g, '').trim() || 'results'} ${new Date(s.endedAt).toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* ---------- editing one game ---------- */
  async function openEditor(gid) {
    document.body.classList.remove('lt');
    let meta = null;
    try { meta = await api.get(`games/${gid}/meta`); } catch {}
    if (!meta) return notFound("That game doesn't exist any more.");
    if (meta.ownerUid !== me.uid) return notFound('Only the person who made this game can edit it. Go back and duplicate it to make your own copy.');
    const eo = { onBack: () => reloadTo('#host'), onRun: () => reloadTo('#host/run/' + gid), onPreview: () => reloadTo('#host/preview/' + gid), onPublish: () => publish(gid), onHelp: openHelp, played: async () => { try { return Object.values(await api.get('sessions') || {}).some(x => x && x.gameId === gid); } catch { return false; } } };
    if (meta.type === 'rounds') {
      document.body.classList.add('lt');
      const mod = await import('./redit.js');
      return mod.start(api.scope('games/' + gid), root, eo);
    }
    applyGame(document.body.classList.contains('dk') ? 'dark' : 'light');
    const mod = await import('./host.js');
    mod.start(api.scope('games/' + gid), root, { mode: 'edit', ...eo });
  }
  function notFound(msg) {
    document.body.classList.add('lt');
    shell('games', `<a href="#host" class="lt-back" onclick="setTimeout(()=>location.reload())">← Games</a><div class="lt-empty"><b>${esc(msg)}</b></div>`);
  }

  /* ---------- rooms ---------- */
  function activeRoom() { try { const r = JSON.parse(localStorage.getItem('bh-live-room')); if (r && r.hostUid === me.uid && Date.now() - r.at < ROOM_HOURS * 3600e3) return r; } catch {} return null; }
  async function startRoom(gid) {
    root.innerHTML = loader('Opening a room');
    let g = null;
    try { g = await api.get('games/' + gid); } catch {}
    const isR = g?.meta?.type === 'rounds', b = g && body(g);
    if (!b) return notFound("That game doesn't exist any more.");
    if (isR && !readyRounds(b.rounds).length) return notFound('This game has no finished rounds yet. Edit it first.');
    const sid = newId(), now = api.now();
    let code = null;
    for (let i = 0; i < 25 && !code; i++) {
      const c = String(1000 + Math.floor(Math.random() * 9000));
      try {
        const res = await api.txn(`rooms/${c}/meta`, cur => (cur && cur.createdAt && now - cur.createdAt < ROOM_HOURS * 3600e3) ? undefined : { hostUid: me.uid, hostName: me.name, gameId: gid, sessionId: sid, createdAt: now, kind: isR ? 'rounds' : 'quiz' });
        if (res.committed) code = c;
      } catch (e) { console.warn('room', c, e); }
    }
    if (!code) return notFound("Couldn't open a room. Check your connection and try again.");
    try {
      const meta = { hostUid: me.uid, hostName: me.name, gameId: gid, sessionId: sid, createdAt: now, kind: isR ? 'rounds' : 'quiz' }, game = { phase: 'lobby', title: b.title || '', description: b.description || '', theme: screenPref() };
      await api.set(`rooms/${code}`, isR ? { meta, deck: { ...b, updatedAt: null }, game } : { meta, quiz: { ...b, updatedAt: null }, game });
    } catch (e) { console.warn(e); return notFound("Couldn't set up the room. Try again."); }
    try { localStorage.setItem('bh-live-room', JSON.stringify({ code, title: b.title || 'Game', hostUid: me.uid, at: Date.now() })); } catch {}
    history.replaceState(null, '', '#host/live/' + code);
    openRoom(code);
  }
  async function openRoom(code) {
    let meta = null;
    try { meta = await api.get(`rooms/${code}/meta`); } catch {}
    if (!meta || meta.hostUid !== me.uid) return notFound("That room isn't yours, or it has closed. Run the game again from the Games page.");
    document.body.classList.remove('lt', 'dk');
    const base = new URL('./', location.href); base.search = ''; base.hash = '';
    const joinUrl = `${base.href}?code=${code}`;
    const mod = await import(meta.kind === 'rounds' ? './rhost.js' : './host.js');
    mod.start(api.scope('rooms/' + code), root, { mode: 'run', code, joinUrl, joinLabel: base.host + base.pathname.replace(/\/$/, ''), onBack: () => { try { localStorage.removeItem('bh-live-room'); } catch {} reloadTo('#host'); } });
    watchForHistory(code, meta);
  }
  async function saveRounds(code, meta) {
    const room = await api.get(`rooms/${code}`) || {}, deck = room.deck || {}, rs = readyRounds(deck.rounds), resp = room.resp || {}, hide = room.hide || {};
    const latest = {};
    for (const k of Object.keys(resp)) { const m = /^r(\d+)t(\d+)$/.exec(k); if (m && (!latest[m[1]] || +m[2] > latest[m[1]].t)) latest[m[1]] = { k, t: +m[2] }; }
    const out = rs.map((r, i) => {
      const key = latest[i]?.k; if (!key) return null;
      const t = tally(r, resp[key], hide[key] || {}), base = { type: r.type, q: prompt(r), answered: t.total };
      if (isChoice(r)) return { ...base, rows: choices(r).map((c, j) => ({ l: c, v: `${t.counts[j]} · ${pct(t.counts[j], t.total)}%`, n: t.counts[j] })) };
      if (r.type === 'cloud') return { ...base, answered: Object.keys(resp[key] || {}).length, rows: t.words.slice(0, 30).map(w => ({ l: w.w, v: people(w.n), n: w.n })) };
      if (r.type === 'open') return { ...base, rows: t.answers.map(a => ({ l: a.t, v: '', n: '' })) };
      if (r.type === 'scale') return { ...base, avg: Math.round(t.avg * 100) / 100, max: r.max, rows: t.counts.map((c, j) => ({ l: String(j + 1), v: plural(c, 'vote'), n: c })) };
      if (r.type === 'rank') return { ...base, rows: t.items.map((x, j) => ({ l: `${j + 1}. ${x.t}`, v: `${x.pts} pts`, n: x.pts })) };
      return base;
    });
    const name = u => players[u]?.name || 'Someone', players = room.players || {}, sub = room.sub || {}, priv = room.priv || {}, notes = room.notes || {}, secret = room.secret || {};
    // Party games keep their own keys: r<i>t<time> for the round, then _<turn> or _v for votes.
    const rks = {};
    for (const k of [...Object.keys(resp), ...Object.keys(sub), ...Object.keys(priv), ...Object.keys(notes), ...Object.keys(secret)]) { const m = /^r(\d+)t(\d+)/.exec(k); if (m && (!rks[m[1]] || +m[2] > +rks[m[1]].split('t')[1])) rks[m[1]] = `r${m[1]}t${m[2]}`; }
    rs.forEach((r, i) => {
      if (!RTYPES[r.type]?.party) return;
      const rk = rks[i]; if (!rk) { out[i] = null; return; }
      const base = { type: r.type, q: prompt(r) };
      if (r.type === 'mlt') { const t = tallyPeople(resp[rk], players); out[i] = { ...base, answered: t.total, rows: t.list.map(x => ({ l: x.name, v: `${x.n} · ${pct(x.n, t.total)}%`, n: x.n })) }; }
      if (r.type === 'who' || r.type === 'ttl') {
        const order = (priv[rk] || {}).order || [];
        out[i] = { ...base, answered: Object.keys(sub[rk] || {}).length, rows: order.map((u, j) => {
          const e = (sub[rk] || {})[u] || {}, votes = Object.entries(resp[`${rk}_${j}`] || {}).filter(([v]) => v !== u).map(([, a]) => a || {});
          const right = votes.filter(a => r.type === 'who' ? a.p === u : a.c === e.lie).length;
          return r.type === 'who' ? { l: `“${e.t}” — ${name(u)}`, v: `${right} of ${votes.length} guessed right`, n: right }
            : { l: `${name(u)}: the lie was “${e['s' + e.lie]}”`, v: `${right} of ${votes.length} spotted it`, n: right };
        }) };
      }
      if (r.type === 'imp') {
        const imp = (priv[rk] || {}).imp, t = tallyPeople(resp[`${rk}_v`], players);
        out[i] = { ...base, answered: t.total, rows: [{ l: `Imposter: ${name(imp)} had “${r.odd}”, everyone else had “${r.word}”`, v: '', n: '' }, ...t.list.map(x => ({ l: x.name, v: plural(x.n, "vote"), n: x.n }))] };
      }
      if (r.type === 'bingo') {
        const rows = Object.entries(resp[rk] || {}).map(([u, a]) => ({ u, n: Object.keys(a?.s || {}).length, lt: a?.lt, ft: a?.ft })).sort((a, b) => (a.lt ?? Infinity) - (b.lt ?? Infinity) || b.n - a.n);
        out[i] = { ...base, answered: rows.length, rows: rows.map((x, k) => ({ l: name(x.u), v: `${x.n} of ${r.size}${x.ft ? ' · full card' : x.lt ? ' · line' : ''}${k === 0 && x.lt ? ' · first bingo' : ''}`, n: x.n })) };
      }
      if (r.type === 'thx') { const n = Object.values(notes[rk] || {}).reduce((a, to) => a + Object.keys(to || {}).length, 0); out[i] = { ...base, answered: n, rows: [{ l: `${plural(n, 'thank-you note')} sent. The notes themselves are private.`, v: '', n: '' }] }; }
      if (r.type === 'rebus') {
        const got = Object.entries(resp[rk] || {}).filter(([, a]) => a && closeEnough(a.t, r.answer)).sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
        out[i] = { ...base, q: `Rebus: ${r.answer}`, answered: Object.keys(resp[rk] || {}).length, rows: got.map(([u]) => ({ l: name(u), v: 'got it', n: 1 })) };
      }
    });
    const points = Object.entries(room.pts || {}).filter(([, p]) => p > 0).map(([u, p]) => ({ name: name(u), p })).sort((a, b) => b.p - a.p);
    await api.set(`sessions/${meta.sessionId}`, { kind: 'rounds', gameId: meta.gameId, title: String(deck.title || 'Untitled game'), hostUid: me.uid, hostName: me.name, code, startedAt: meta.createdAt, endedAt: TS,
      status: 'end', playerCount: Object.keys(room.players || {}).length, rounds: out.filter(Boolean), points });
  }
  // When a game ends, save it to History. Saved again if the host carries on to the winners.
  function watchForHistory(code, meta) {
    let savedFor = '';
    liveWatch = api.on(`rooms/${code}/game/phase`, async phase => {
      if (!['done', 'final', 'end'].includes(phase) || savedFor === phase) return;
      savedFor = phase;
      if (meta.kind === 'rounds') return saveRounds(code, meta).catch(e => { console.warn('history save failed', e); savedFor = ''; });
      try {
        const room = await api.get(`rooms/${code}`) || {};
        const quiz = room.quiz || {}, qs = toArr(quiz.questions).map(cleanQ), scores = room.scores || {}, answers = room.answers || {}, players = room.players || {};
        const st = standings(scores).map(p => ({ name: p.name, score: p.score, correct: p.correct, pos: p.pos, tied: p.tied,
          picks: qs.map((_, i) => { const a = answers[String(i)]?.[p.uid]; return a && typeof a.choice === 'number' ? LETTERS[a.choice] : '-'; }).join(',') }));
        const qstats = qs.map((q, i) => { const a = Object.values(answers[String(i)] || {}).filter(x => x && typeof x.choice === 'number'); return { q: q.q, answer: q.answers.map(j => q.options[j]).join(' / '), answered: a.length, right: a.filter(x => q.answers.includes(x.choice)).length }; });
        await api.set(`sessions/${meta.sessionId}`, { gameId: meta.gameId, title: String(quiz.title || 'Untitled game'), hostUid: me.uid, hostName: me.name, code, startedAt: meta.createdAt, endedAt: TS,
          status: phase, playerCount: Math.max(Object.keys(players).length, st.length), standings: st, questions: qstats });
      } catch (e) { console.warn('history save failed', e); savedFor = ''; }
    });
  }
}
