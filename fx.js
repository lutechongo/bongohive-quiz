/* Confetti and a drum roll, made in the browser: no downloads needed. */
export function confetti({ count = 240, duration = 4500 } = {}) {
  try { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch {}
  const c = document.createElement('canvas');
  Object.assign(c.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: 9999 });
  document.body.append(c);
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  c.width = W * dpr; c.height = H * dpr;
  const x = c.getContext('2d'); x.scale(dpr, dpr);
  const cols = ['#F2B705', '#FFD24D', '#FFFFFF', '#3B82F6', '#60A5FA', '#EC4899', '#F472B6', '#F97316', '#FB923C', '#A855F7', '#22C55E'];
  const ps = [], k = Math.max(0.55, Math.min(1.3, H / 800));
  const burst = (ox, oy, ang, spread, n) => {
    for (let i = 0; i < n; i++) {
      const a = ang + (Math.random() - 0.5) * spread, v = (10 + Math.random() * 10) * k;
      ps.push({ x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: 6 + Math.random() * 8, h: 4 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: cols[i % cols.length] });
    }
  };
  burst(0, H, -Math.PI / 3, 0.9, count / 2); burst(W, H, -2 * Math.PI / 3, 0.9, count / 2);
  setTimeout(() => { for (let i = 0; i < count / 2; i++) ps.push({ x: Math.random() * W, y: -20 - Math.random() * H * 0.3, vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 2, w: 6 + Math.random() * 8, h: 4 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: cols[i % cols.length] }); }, 500);
  const t0 = performance.now();
  (function frame(now) {
    x.clearRect(0, 0, W, H);
    for (const p of ps) {
      p.vy += 0.22 * k; p.vx *= 0.99; p.vy *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      if (p.y > H + 40) continue;
      x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.cos(p.r * 2)); x.restore();
    }
    if (now - t0 < duration + 2500) requestAnimationFrame(frame); else c.remove();
  })(t0);
}

/** A 'seconds'-long snare roll that speeds up, then a crash and a short fanfare. Call it from a click. */
export function drumroll(seconds = 5) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = new AC(); ctx.resume?.();
    const noise = len => { const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
    const short = noise(0.15), long = noise(2.5), out = ctx.createGain(); out.gain.value = 0.9; out.connect(ctx.destination);
    const hit = (t, vol) => {
      const s = ctx.createBufferSource(); s.buffer = short;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.7;
      const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + 0.1);
      const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.05);
      og.gain.setValueAtTime(vol * 0.35, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.06); o.connect(og).connect(out); o.start(t); o.stop(t + 0.07);
    };
    const start = ctx.currentTime + 0.05, end = start + seconds;
    for (let t = start; t < end;) { const p = (t - start) / seconds; hit(t, 0.18 + 0.5 * p * p); t += 0.1 - 0.06 * p; }
    const s = ctx.createBufferSource(); s.buffer = long; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 4500;
    const cg = ctx.createGain(); cg.gain.setValueAtTime(0.7, end); cg.gain.exponentialRampToValueAtTime(0.001, end + 2.2); s.connect(hp).connect(cg).connect(out); s.start(end);
    const b = ctx.createOscillator(), bg = ctx.createGain(); b.frequency.setValueAtTime(70, end); b.frequency.exponentialRampToValueAtTime(40, end + 0.4);
    bg.gain.setValueAtTime(0.9, end); bg.gain.exponentialRampToValueAtTime(0.001, end + 0.6); b.connect(bg).connect(out); b.start(end); b.stop(end + 0.7);
    [523.25, 659.25, 783.99, 1046.5].forEach((fq, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = fq;
      const t = end + 0.05 + i * 0.09; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
      o.connect(g).connect(out); o.start(t); o.stop(t + 1.5);
    });
    setTimeout(() => ctx.close?.(), (seconds + 3) * 1000);
  } catch {}
}
