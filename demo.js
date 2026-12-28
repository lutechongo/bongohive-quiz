// The demo: a welcome, seven scenes from the real screens, and a feedback ending, with captions and a spoken voiceover.
// The voice uses the browser's built-in speech, so there is no video or audio file to keep up to date.
import { emblem } from './loader.js';

// Paste the Google Form link here (from the form's Send → link). While it is empty, the Share feedback button is hidden.
export const FEEDBACK_URL = '';

const SCENES = [
  ['Welcome', "Welcome to BH Fun, BongoHive's own icebreakers, quizzes and party games. Let me walk you through how to use it.", 'intro'],
  ['Create a game', 'First, press New game. Give it a name, and pick a type: a quiz, a party game, or a mix.', 1],
  ['Add your rounds', 'Add your rounds. Fill in each one, and tap plus to add another.', 2],
  ['Preview it', 'Press Preview to see the big screen and a phone side by side, with pretend players.', 3],
  ['Publish', "When it's ready, press Publish. It now shows under Games for everyone at BongoHive.", 4],
  ['Run it on the day', 'On the day, press Run. People scan the QR code, or type the room code and their name.', 5],
  ['See the results', 'When it ends, open the game to see every run, the winners, and how each round went.', 6],
  ['Rerun it', 'Want to play it again? Press Rerun. It starts a fresh session, and earlier results stay saved.', 7],
  ['Feedback', "That's it. Have fun! If you have an idea, or something could work better, press Share feedback and tell us.", 'outro']
];
const SCENE_MS = 8000, TOTAL = SCENES.length * SCENE_MS;
const mmss = ms => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const ic = d => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const PAUSE_I = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg>';
const PLAY_I = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.2-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z" fill="currentColor"/></svg>';
const VOICE = 'M4 9v6h4l5 4V5L8 9zM16 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12', MUTE = 'M4 9v6h4l5 4V5L8 9zM17 9l5 5M22 9l-5 5';
const CHAT = 'M4 5h16v11H9l-5 4z', AGAIN = 'M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4';

// One British voice for the whole demo, picked once. The most natural-sounding voices come first.
const PREFER = [/sonia.*natural|libby.*natural|maisie.*natural|ryan.*natural/i, /microsoft (sonia|libby|maisie|ryan|thomas)/i, /google uk english female/i, /google uk english male/i, /serena|kate|stephanie|martha|arthur|daniel/i];
let chosen;
function pickVoice(speech) {
  if (chosen !== undefined) return chosen;
  const vs = speech.getVoices(); if (!vs.length) return null;
  const gb = vs.filter(v => /en[-_]GB/i.test(v.lang));
  chosen = null;
  for (const re of PREFER) { const v = gb.find(x => re.test(x.name)); if (v) { chosen = v; break; } }
  chosen = chosen || gb.find(v => !v.localService) || gb[0] || vs.find(v => /^en/i.test(v.lang)) || null;
  return chosen;
}
function voicesReady(speech) {
  return new Promise(res => {
    if (!speech || speech.getVoices().length) return res();
    const done = () => { speech.removeEventListener?.('voiceschanged', done); res(); };
    speech.addEventListener?.('voiceschanged', done); setTimeout(done, 1500);
  });
}

function card(kind) {
  if (kind === 'intro') return `<div class="demo-card"><span class="demo-em">${emblem(120, '#F5F2EA').replace('role="img" aria-label="Loading"', 'aria-hidden="true"')}</span><h2>Welcome to <em>BH Fun</em></h2><p>BongoHive's own icebreakers, quizzes and party games.<br>Let me walk you through how to use it.</p></div>`;
  return `<div class="demo-card"><h2>That's it. <em>Have fun!</em></h2><p>Got an idea, or something that could work better?<br>Tell us in a 2-minute feedback form.</p>
    <div class="demo-acts">${FEEDBACK_URL ? `<a class="gold" href="${FEEDBACK_URL}" target="_blank" rel="noopener">${ic(CHAT)}Share feedback</a>` : ''}<button type="button" id="dAgain">${ic(AGAIN)}Watch again</button></div></div>`;
}

export async function play() {
  const speech = 'speechSynthesis' in window ? window.speechSynthesis : null;
  let voiceOn = (() => { try { return localStorage.getItem('bh-demo-voice') !== 'off'; } catch { return true; } })() && !!speech;
  let k = 0, t0 = 0, elapsed = 0, paused = false, raf = 0, spoken = -1, speaking = false, ended = false;
  const d = document.createElement('div'); d.className = 'demo'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'BH Fun in one minute');
  d.innerHTML = `<div class="demo-top"><b>BH Fun in one minute</b><button type="button" id="dX">Close ✕</button></div>
    <div class="demo-box"><div class="demo-stage">${SCENES.map(([, , s], i) => typeof s === 'number' ? `<img class="demo-sc" src="demo-${s}.jpg" alt="" ${i > 1 ? 'loading="lazy"' : ''}>` : `<div class="demo-sc">${card(s)}</div>`).join('')}
      <div class="demo-cap" aria-live="polite"><div><b id="dT"></b><p id="dL"></p></div></div></div>
      <div class="demo-ctl"><div class="demo-segs">${SCENES.map(([t], i) => `<button type="button" data-k="${i}" aria-label="Jump to ${t}"><i><i></i></i><span>${t}</span></button>`).join('')}</div>
        <div class="demo-row"><button type="button" class="pp" id="dP" aria-label="Pause"></button>
          ${speech ? `<button type="button" class="vo" id="dV" aria-pressed="${voiceOn}"></button>` : '<span class="mutd">Captions only on this browser</span>'}<span class="mutd tnum" id="dTime">0:00 / ${mmss(TOTAL)}</span><span class="mutd">· Captions on</span>
          <span class="mutd tip2">Tap a step to jump to it</span></div></div></div>`;
  document.body.appendChild(d);
  const $ = s => d.querySelector(s), scs = [...d.querySelectorAll('.demo-sc')], bars = [...d.querySelectorAll('.demo-segs i>i')];

  // Speak a line sentence by sentence, all with the same voice, slightly slower, so it pauses where a person would.
  function say(i) {
    if (!speech || !voiceOn) return;
    speech.cancel(); spoken = i; speaking = true;
    const v = pickVoice(speech), parts = SCENES[i][1].match(/[^.!?]+[.!?]+/g) || [SCENES[i][1]];
    parts.forEach((p, n) => {
      const u = new SpeechSynthesisUtterance(p.trim());
      if (v) u.voice = v; u.lang = v?.lang || 'en-GB'; u.rate = 0.94; u.pitch = 1;
      if (n === parts.length - 1) u.onend = u.onerror = () => { if (spoken === i) speaking = false; };
      speech.speak(u);
    });
  }
  function show(i) {
    k = i; elapsed = 0; t0 = performance.now(); ended = false;
    scs.forEach((el, j) => { el.classList.toggle('on', j === i); if (j === i) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; } });
    const num = i > 0 && i < SCENES.length - 1 ? `<span>${i}.</span> ` : '';
    $('#dT').innerHTML = num + SCENES[i][0]; $('#dL').textContent = SCENES[i][1];
    bars.forEach((b, j) => { b.style.width = j < i ? '100%' : '0'; });
    $('#dAgain') && ($('#dAgain').onclick = () => { paused = false; setPP(); show(0); });
    say(i);
  }
  function loop(now) {
    const e = paused ? elapsed : elapsed + (now - t0), f = Math.min(1, e / SCENE_MS);
    bars[k].style.width = (f * 100).toFixed(1) + '%';
    $('#dTime').textContent = `${mmss(Math.min(TOTAL, k * SCENE_MS + Math.min(e, SCENE_MS)))} / ${mmss(TOTAL)}`;
    if (!paused && f >= 1 && !(voiceOn && speaking)) {
      if (k < SCENES.length - 1) show(k + 1); else { elapsed = e; paused = true; ended = true; setPP(); }
    }
    raf = requestAnimationFrame(loop);
  }
  const setPP = () => { const b = $('#dP'); b.innerHTML = paused ? PLAY_I : PAUSE_I; b.setAttribute('aria-label', paused ? 'Play' : 'Pause'); };
  const setV = () => { const b = $('#dV'); if (b) { b.innerHTML = `${ic(voiceOn ? VOICE : MUTE)}Voiceover ${voiceOn ? 'on' : 'off'}`; b.setAttribute('aria-pressed', voiceOn); } };
  $('#dP').onclick = () => {
    if (ended) { paused = false; setPP(); return show(0); }
    paused = !paused;
    if (paused) { elapsed += performance.now() - t0; speech?.pause(); } else { t0 = performance.now(); speech?.resume(); }
    setPP();
  };
  $('#dV')?.addEventListener('click', () => { voiceOn = !voiceOn; try { localStorage.setItem('bh-demo-voice', voiceOn ? 'on' : 'off'); } catch {} if (!voiceOn) { speech.cancel(); speaking = false; } else say(k); setV(); });
  d.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { paused = false; setPP(); show(+b.dataset.k); });
  const close = () => { cancelAnimationFrame(raf); speech?.cancel(); d.remove(); document.removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape') close(); if (e.key === ' ' && !e.target.closest('button,a')) { e.preventDefault(); $('#dP').click(); } };
  document.addEventListener('keydown', key);
  $('#dX').onclick = close; d.onclick = e => { if (e.target === d) close(); };
  setPP(); setV(); scs[0].classList.add('on'); $('#dX').focus();
  await voicesReady(speech);
  if (!d.isConnected) return;
  show(0); raf = requestAnimationFrame(loop);
}
