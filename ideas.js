// Game ideas: anyone at BongoHive suggests a game BH Fun doesn't have, everyone votes, and managers set each idea's status.
// Data: ideas/<id> holds the suggestion; ideaVotes/<id>/<uid> is 1 (thumbs up) or -1 (thumbs down).
// Managers are listed in the database under managers/<email with dots as commas>, added in the Firebase console (see README).
import { esc, TS, newId, plural } from './core.js';
import { svg } from './theme.js';

export const BULB = 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z';
const THUMB = 'M7 10v10H4V10zM7 10l4-7c1.4 0 2.3 1.2 2 2.5L12.5 9H19a2 2 0 0 1 2 2.3l-1.2 6.8A2 2 0 0 1 17.8 20H7';
const SEND = 'M4 12l16-8-6 16-2.5-6.5z';
export const STATUS = {
  new: ['New idea', 'Not looked at yet'],
  building: ['Being built', 'Someone is making it'],
  ready: ['Ready to play', "It's in Party games now"],
  parked: ['Not for now', 'Parked, with a reason']
};
const PLAYERS = [['any', 'Any number'], ['3', '3 or more'], ['5', '5 or more'], ['10', '10 or more']];
const LENGTH = [['5', 'About 5 minutes'], ['10', 'About 10 minutes'], ['20', 'About 20 minutes'], ['30', '30 minutes or more']];
const POINTS = [['yes', 'Yes, for right answers'], ['votes', 'Yes, from votes'], ['no', 'No points, just fun']];
const label = (list, v) => (list.find(([k]) => k === v) || [, ''])[1];
export const emailKey = e => String(e || '').toLowerCase().replace(/\./g, ',');
const fmt = t => t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const fmtShort = t => t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
export const pill = st => `<span class="st idea-${esc(st)}">${esc((STATUS[st] || STATUS.new)[0])}</span>`;
const steps = s => String(s || '').split('\n').map(x => x.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);

export function list(ideas) {
  return Object.entries(ideas || {}).filter(([, x]) => x && x.name).map(([id, x]) => ({ id, ...x, status: STATUS[x.status] ? x.status : 'new' }));
}
export function tally(votes, id, uid) {
  const v = votes?.[id] || {}; let up = 0, down = 0;
  for (const n of Object.values(v)) { if (n === 1) up++; else if (n === -1) down++; }
  return { up, down, mine: v[uid] || 0 };
}

function voteBtns(c, x, size = '') {
  const t = tally(c.votes, x.id, c.me.uid);
  const b = (dir, n) => `<button type="button" class="vote ${dir > 0 ? 'up' : 'down'} ${size}" data-vote="${dir}" data-id="${esc(x.id)}" aria-pressed="${t.mine === dir}" aria-label="${dir > 0 ? "I'd play this" : 'Not for me'}, ${n} so far">${dir > 0 ? svg(THUMB, 17) : `<span class="flip">${svg(THUMB, 17)}</span>`}${n}</button>`;
  return `<div class="votes ${size}">${b(1, t.up)}${b(-1, t.down)}</div>`;
}
function bindVotes(c, el) {
  el.querySelectorAll('[data-vote]').forEach(b => b.onclick = async () => {
    const id = b.dataset.id, dir = +b.dataset.vote, cur = tally(c.votes, id, c.me.uid).mine, path = `ideaVotes/${id}/${c.me.uid}`;
    b.disabled = true;
    try { if (cur === dir) await c.api.remove(path); else await c.api.set(path, dir); }
    catch (e) { console.warn(e); b.disabled = false; c.toast?.("Couldn't save your vote. Try again."); }
  });
}

// The sketch drawn from what the person wrote: a big screen and a phone, rough on purpose.
export function sketch(x) {
  const name = esc(x.name || 'Your game'), scr = esc(x.screen || 'What the big screen shows'), ph = esc(x.phones || 'What people do on their phones');
  return `<div class="sk"><div class="sk-big"><div class="sk-top"><span>Round 1 of 5 · ${name}</span><span><b>8</b> of 12 answered</span></div>
    <div class="sk-body"><div class="sk-ph">${scr}</div><div class="sk-side"><b>${name}</b><span>Play on your phone</span></div></div></div>
    <div class="sk-phone"><b>${name}</b><span>${ph}</span><i class="on"></i><i></i><i></i><i></i></div></div>`;
}
const card = x => `<div class="lt-type idea-card"><span class="lt-ti">${svg(BULB, 19)}</span>${pill(x.status || 'new')}<b>${esc(x.name || 'Game name')}</b><span class="mut small">${esc(x.desc || 'One-line description')}</span></div>`;

/* ---------- the strip on the New game page ---------- */
export function strip(c) {
  const xs = list(c.ideas).map(x => ({ ...x, t: tally(c.votes, x.id, c.me.uid) })).filter(x => x.status !== 'parked')
    .sort((a, b) => (b.t.up - b.t.down) - (a.t.up - a.t.down) || (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 3);
  const tile = `<a class="lt-type idea-new" href="#host/suggest"><span class="lt-ti">${svg(BULB, 19, '#1F1A12')}</span><b>Suggest a game</b><span class="mut small">Got an idea we don't have? Describe it and we'll build it</span></a>`;
  const n = list(c.ideas).length;
  const row = xs.length ? `<div class="idea-strip-h"><b>Ideas from the team</b><a href="#host/ideas">See all ${plural(n, 'idea')} →</a></div>
    <div class="idea-strip">${xs.map(x => `<a href="#host/ideas/${esc(x.id)}"><b>${esc(x.name)}</b>${pill(x.status)}<span class="mut small">${svg(THUMB, 14)}${x.t.up}</span></a>`).join('')}</div>` : '';
  return { tile, row };
}

/* ---------- the Ideas page ---------- */
export function renderList(c) {
  const all = list(c.ideas), f = c.state.ideaF || 'all', sort = c.state.ideaSort || 'new';
  const counts = { all: all.length }; for (const k of Object.keys(STATUS)) counts[k] = all.filter(x => x.status === k).length;
  let xs = f === 'all' ? all : all.filter(x => x.status === f);
  xs = xs.map(x => ({ ...x, t: tally(c.votes, x.id, c.me.uid) }));
  xs.sort(sort === 'top' ? (a, b) => (b.t.up - b.t.down) - (a.t.up - a.t.down) || (b.createdAt || 0) - (a.createdAt || 0) : (a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const seg = [['all', 'All'], ['new', 'New ideas'], ['building', 'Being built'], ['ready', 'Ready to play'], ['parked', 'Not for now']]
    .map(([k, t]) => `<button type="button" data-if="${k}" aria-pressed="${f === k}">${t} (${counts[k] || 0})</button>`).join('');
  const rows = xs.map(x => `<div class="idea-row">${voteBtns(c, x)}
    <a class="idea-main" href="#host/ideas/${esc(x.id)}"><span class="idea-t"><b>${esc(x.name)}</b>${pill(x.status)}</span><span>${esc(x.desc || '')}</span>
      <span class="mut small">Suggested by ${esc(x.byName || 'someone')} · ${fmtShort(x.createdAt)}${x.status === 'building' && x.builder ? ' · being built by ' + esc(x.builder) : ''}${x.note ? ' · ' + esc(x.note) : ''}</span></a>
    <a class="lt-btn ghost sm" href="#host/ideas/${esc(x.id)}">Open</a></div>`).join('');
  c.shell('ideas', `<div class="lt-head"><div><h1>Game ideas</h1><p class="mut">Games people at BongoHive want. Thumbs up the ones you'd play, thumbs down the ones you wouldn't. The most wanted get built first.</p></div>
      <a class="lt-btn" href="#host/suggest">${svg(BULB, 18)}Suggest a game</a></div>
    <div class="lt-tools"><div class="lt-seg idea-seg" role="group" aria-label="Show">${seg}</div>
      <label class="lt-sel idea-sort"><span>Sort</span><select id="iSort"><option value="new" ${sort === 'new' ? 'selected' : ''}>Newest first</option><option value="top" ${sort === 'top' ? 'selected' : ''}>Most wanted</option></select></label></div>
    <div class="idea-list">${rows || `<div class="lt-empty"><b>${all.length ? 'No ideas here yet' : 'No game ideas yet'}</b><span class="mut">${all.length ? 'Try another filter.' : 'Be the first: suggest a game BH Fun doesn\'t have.'}</span></div>`}</div>`);
  c.root.querySelectorAll('[data-if]').forEach(b => b.onclick = () => { c.state.ideaF = b.dataset.if; renderList(c); });
  c.root.querySelector('#iSort').onchange = e => { c.state.ideaSort = e.target.value; renderList(c); };
  bindVotes(c, c.root);
}

/* ---------- one idea, with the manager's panel ---------- */
export function renderOne(c, id) {
  const raw = c.ideas?.[id];
  if (!raw) return c.shell('ideas', `<a href="#host/ideas" class="lt-back">← Game ideas</a><div class="lt-empty"><b>This idea isn't here any more</b><span class="mut">It may have been removed.</span></div>`);
  const x = list({ [id]: raw })[0], mine = x.by === c.me.uid;
  const facts = [['On the big screen', x.screen], ['On phones', x.phones], ['Players', label(PLAYERS, x.players)], ['How long', label(LENGTH, x.length)], ['Points', label(POINTS, x.points)]].filter(([, v]) => v);
  const ms = c.state.manageSt && c.state.manageId === id ? c.state.manageSt : x.status;
  const keep = c.state.mgr?.id === id ? c.state.mgr : { builder: x.builder || '', note: x.note || '' };   // what a manager typed survives a re-render when someone votes
  const manage = c.isManager ? `<aside class="lt-box idea-manage"><div><h2>Manage this idea</h2><span class="mut small">Only BH Fun managers see this</span></div>
    <fieldset><legend><b>Status</b></legend>${Object.entries(STATUS).map(([k, [t, d]]) => `<label class="idea-st ${ms === k ? 'on' : ''}"><input type="radio" name="ist" value="${k}" ${ms === k ? 'checked' : ''}><span><b>${t}</b><span class="mut small">${d}</span></span>${pill(k)}</label>`).join('')}</fieldset>
    <label class="re-f"><b>Who's building it</b><input id="iBuilder" maxlength="40" value="${esc(keep.builder)}" placeholder="e.g. Lute Chongo" autocomplete="off"></label>
    <label class="re-f"><b>Note for everyone <span class="mut small">(optional)</span></b><textarea id="iNote" class="plain" maxlength="140" rows="3" placeholder="e.g. Building it for the January team meeting">${esc(keep.note)}</textarea><span class="mut small">Shown on the idea, for example why it's parked or when it's coming</span></label>
    <div class="idea-acts"><button type="button" class="lt-btn" id="iSave">Save status</button></div><p class="lt-err" id="iErr" role="alert"></p>
    <span class="mut small">${esc(x.byName || 'The person who suggested it')} sees a note on their Games page when the status changes.</span></aside>` : '';
  c.shell('ideas', `<a href="#host/ideas" class="lt-back">← Game ideas</a><div class="idea-one ${c.isManager ? 'mgr' : ''}"><section class="idea-det">
    <div class="idea-dh"><div><div class="idea-t"><h1>${esc(x.name)}</h1>${pill(x.status)}</div><p>${esc(x.desc || '')}</p>
      <span class="mut small">Suggested by ${esc(x.byName || 'someone')} · ${fmt(x.createdAt)}${x.builder && x.status === 'building' ? ' · being built by ' + esc(x.builder) : ''}</span>${x.note ? `<p class="idea-note">${esc(x.note)}</p>` : ''}</div>${voteBtns(c, x, 'row')}</div>
    <div class="lt-box"><h2>How to play</h2><ol class="idea-steps">${steps(x.steps).map(s => `<li>${esc(s)}</li>`).join('') || '<li class="mut">No steps given.</li>'}</ol></div>
    ${facts.length ? `<div class="lt-box idea-facts">${facts.map(([k, v]) => `<div><span class="mut small">${k}</span><span>${esc(v)}</span></div>`).join('')}</div>` : ''}
    <div class="lt-box idea-skb"><div><h2>Rough sketch</h2><span class="mut small">Drawn from what ${esc((x.byName || 'they').split(' ')[0])} wrote.</span></div>${sketch(x)}</div>
    ${mine && x.status === 'new' ? `<div><button type="button" class="lt-btn ghost sm danger" id="iDel">Remove my idea</button></div>` : ''}</section>${manage}</div>`);
  bindVotes(c, c.root);
  c.root.querySelectorAll('input[name=ist]').forEach(r => r.onchange = () => { c.state.manageId = id; c.state.manageSt = r.value; c.root.querySelectorAll('.idea-st').forEach(l => l.classList.toggle('on', l.querySelector('input').checked)); });
  ['#iBuilder', '#iNote'].forEach(sel => c.root.querySelector(sel)?.addEventListener('input', () => { c.state.mgr = { id, builder: c.root.querySelector('#iBuilder').value, note: c.root.querySelector('#iNote').value }; }));
  c.root.querySelector('#iSave')?.addEventListener('click', async e => {
    const st = c.root.querySelector('input[name=ist]:checked')?.value || x.status, btn = e.currentTarget; btn.disabled = true;
    const upd = { builder: c.root.querySelector('#iBuilder').value.trim().slice(0, 40), note: c.root.querySelector('#iNote').value.trim().replace(/\s+/g, ' ').slice(0, 140) };
    if (st !== x.status) { upd.status = st; upd.statusAt = TS; }
    try { await c.api.update('ideas/' + id, upd); c.state.manageSt = null; c.state.mgr = null; c.toast?.('Status saved'); }
    catch (err) { console.warn(err); c.root.querySelector('#iErr').textContent = "Couldn't save. Only BH Fun managers can change an idea's status."; btn.disabled = false; }
  });
  c.root.querySelector('#iDel')?.addEventListener('click', async () => {
    if (!confirm('Remove your idea? Its votes go too.')) return;
    try { await c.api.remove('ideaVotes/' + id); await c.api.remove('ideas/' + id); location.hash = '#host/ideas'; } catch (e) { console.warn(e); }
  });
}

/* ---------- suggest a game ---------- */
export function renderSuggest(c) {
  const d = c.state.draft || (c.state.draft = { name: '', desc: '', steps: '', screen: '', phones: '', players: 'any', length: '10', points: 'yes' });
  const opts = (list2, v) => list2.map(([k, t]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${t}</option>`).join('');
  c.shell('games', `<a href="#host/new" class="lt-back">← New game</a><div class="lt-head"><div><h1>Suggest a game</h1><p class="mut">Describe a game we don't have yet. Everyone can see ideas and vote, and the most wanted get built first.</p></div></div>
    <form id="sugF" class="sug" novalidate><div class="sug-form">
      <label class="re-f"><b>Game name</b><input data-k="name" maxlength="40" required value="${esc(d.name)}" placeholder="e.g. Guess the baby photo" autocomplete="off"></label>
      <label class="re-f"><b>One-line description</b><input data-k="desc" maxlength="90" required value="${esc(d.desc)}" placeholder="e.g. Guess which colleague is in each baby photo" autocomplete="off"><span class="mut small">Shown on the game card</span></label>
      <label class="re-f"><b>How to play</b><textarea data-k="steps" class="plain" rows="5" maxlength="600" required placeholder="1. Everyone uploads a baby photo before the game.&#10;2. The big screen shows one photo at a time.&#10;3. Everyone picks on their phone who they think it is.">${esc(d.steps)}</textarea><span class="mut small">One step per line</span></label>
      <div class="sug-two"><label class="re-f"><b>On the big screen</b><input data-k="screen" maxlength="80" value="${esc(d.screen)}" placeholder="e.g. One baby photo, big, with a timer" autocomplete="off"></label>
        <label class="re-f"><b>On phones</b><input data-k="phones" maxlength="80" value="${esc(d.phones)}" placeholder="e.g. A list of names to pick from" autocomplete="off"></label></div>
      <div class="sug-three"><label class="lt-sel"><span>Players</span><select data-k="players">${opts(PLAYERS, d.players)}</select></label>
        <label class="lt-sel"><span>How long</span><select data-k="length">${opts(LENGTH, d.length)}</select></label>
        <label class="lt-sel"><span>Points</span><select data-k="points">${opts(POINTS, d.points)}</select></label></div></div>
    <div class="sug-prev"><div class="lt-box"><h2>Preview: the game card</h2><div id="pvCard" class="sug-card">${card(d)}</div></div>
      <div class="lt-box"><h2>Preview: a rough sketch of how it plays</h2><div id="pvSk">${sketch(d)}</div><span class="mut small">Drawn from what you wrote, so the team sees your idea the way you picture it. The real game may look a little different.</span></div>
      <p class="lt-err" id="sErr" role="alert"></p><div class="idea-acts"><a class="lt-btn ghost" href="#host/new">Cancel</a><button type="submit" class="lt-btn">${svg(SEND, 17)}Send idea</button></div></div></form>`);
  const f = c.root.querySelector('#sugF');
  f.querySelectorAll('[data-k]').forEach(el => el.addEventListener('input', () => {
    d[el.dataset.k] = el.value; c.root.querySelector('#sErr').textContent = '';
    c.root.querySelector('#pvCard').innerHTML = card(d); c.root.querySelector('#pvSk').innerHTML = sketch(d);
  }));
  f.querySelector('[data-k=name]').focus();
  f.onsubmit = async e => {
    e.preventDefault();
    const miss = [['name', 'a game name'], ['desc', 'a one-line description'], ['steps', 'how to play']].filter(([k]) => !String(d[k]).trim());
    if (miss.length) { c.root.querySelector('#sErr').textContent = 'Add ' + miss.map(m => m[1]).join(' and ') + '.'; f.querySelector(`[data-k=${miss[0][0]}]`).focus(); return; }
    const btn = e.submitter; if (btn) btn.disabled = true;
    const id = newId(), clean = s => String(s || '').trim().replace(/[ \t]+/g, ' ');
    const rec = { name: clean(d.name).slice(0, 40), desc: clean(d.desc).slice(0, 90), steps: clean(d.steps).replace(/\n{2,}/g, '\n').slice(0, 600), screen: clean(d.screen).slice(0, 80), phones: clean(d.phones).slice(0, 80),
      players: d.players, length: d.length, points: d.points, by: c.me.uid, byName: c.me.name, createdAt: TS, status: 'new' };
    try { await c.api.set('ideas/' + id, rec); c.state.draft = null; location.hash = '#host/ideas/' + id; c.toast?.('Thanks! Your idea is up for everyone to see'); }
    catch (err) { console.warn(err); c.root.querySelector('#sErr').textContent = "Couldn't send your idea. Check your connection and try again."; if (btn) btn.disabled = false; }
  };
}

/* ---------- a note on the Games page when a manager changes the status of your idea ---------- */
const SEEN = 'bh-idea-seen';
export function notice(c) {
  let seen = {}; try { seen = JSON.parse(localStorage.getItem(SEEN) || '{}'); } catch {}
  const x = list(c.ideas).filter(i => i.by === c.me.uid && i.statusAt && i.statusAt > (seen[i.id] || 0)).sort((a, b) => b.statusAt - a.statusAt)[0];
  if (!x) return '';
  return `<div class="idea-notice" data-seen="${esc(x.id)}" data-at="${x.statusAt}"><span class="lt-ti">${svg(BULB, 18)}</span><span>Your idea <b>${esc(x.name)}</b> is now ${pill(x.status)}${x.note ? ` · ${esc(x.note)}` : ''}</span>
    <a class="lt-btn ghost sm" href="#host/ideas/${esc(x.id)}">Open</a><button type="button" class="x" aria-label="Dismiss">✕</button></div>`;
}
export function bindNotice(root) {
  const n = root.querySelector('.idea-notice'); if (!n) return;
  const mark = () => { let seen = {}; try { seen = JSON.parse(localStorage.getItem(SEEN) || '{}'); } catch {} seen[n.dataset.seen] = +n.dataset.at; try { localStorage.setItem(SEEN, JSON.stringify(seen)); } catch {} };
  n.querySelector('.x').onclick = () => { mark(); n.remove(); };
  n.querySelector('a').addEventListener('click', mark);
}
