'use strict';
// Alles, was man sieht: Hintergründe, Ninjas, Blöcke, Effekte, Anzeigen und Menüs.
const Render = (() => {
  const FONT = '"Arial Rounded MT Bold", "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  const TAU = Math.PI * 2;
  const THEMES = {
    bamboo:  { sky: ['#4fc3f7', '#d4f4ff'], far: '#a5dbb0', mid: '#74c482', ground: '#7ccf52', grass2: '#5aa83a', dirt: '#a8723f', dirt2: '#87592f', rock: '#9b8f82', rock2: '#7a6f63' },
    ice:     { sky: ['#6fb1ee', '#eaf6ff'], far: '#cfe2f3', mid: '#aecde9', ground: '#f6fbff', grass2: '#cfe3f3', dirt: '#86a5c2', dirt2: '#67869f', rock: '#8496ab', rock2: '#66778c' },
    volcano: { sky: ['#ff6e4a', '#ffd38f'], far: '#b65a4b', mid: '#86423b', ground: '#6e5a54', grass2: '#55443f', dirt: '#433330', dirt2: '#2f2321', rock: '#615049', rock2: '#4a3c37' },
    boss:    { sky: ['#21124a', '#9a5cb8'], far: '#46306e', mid: '#33224f', ground: '#55437a', grass2: '#3d2f5c', dirt: '#2a1f40', dirt2: '#1c142d', rock: '#56477a', rock2: '#3e325c' },
  };
  let view = { l: 0, r: W, t: 0, b: H };
  let parts = [];
  let shake = 0, flash = 0;

  // ---------- kleine Helfer ----------
  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); }
  function ellipse(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU); }
  function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  function text(ctx, str, x, y, size, color, o = {}) {
    ctx.font = `bold ${size}px ${FONT}`;
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = o.base || 'middle';
    if (o.stroke) {
      ctx.lineJoin = 'round'; ctx.lineWidth = o.sw || size * 0.2; ctx.strokeStyle = o.stroke;
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = color; ctx.fillText(str, x, y);
  }
  function panel(ctx, x, y, w, h, o = {}) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
    rr(ctx, x, y, w, h, o.r || 18);
    ctx.fillStyle = o.fill || 'rgba(255,255,255,0.88)'; ctx.fill();
    ctx.restore();
    if (o.stroke) { rr(ctx, x, y, w, h, o.r || 18); ctx.lineWidth = o.lw || 3; ctx.strokeStyle = o.stroke; ctx.stroke(); }
  }

  // ---------- Partikel ----------
  function add(p) { parts.push(Object.assign({ age: 0, life: 1, vx: 0, vy: 0, g: 0, rot: 0, vr: 0 }, p)); }
  const MAT_COLORS = { wood: ['#e7b75f', '#b9822f', '#f6d58b'], ice: ['#c9ecff', '#8fd0f5', '#ffffff'],
    stone: ['#a3acb7', '#76808b', '#c7ced6'], barrel: ['#e53e3e', '#9b2c2c', '#ffd93d'], rock: ['#888', '#666', '#aaa'] };

  function debris(x, y, w, h, mat, n) {
    const cols = MAT_COLORS[mat] || MAT_COLORS.wood;
    for (let i = 0; i < n; i++) {
      add({ kind: 'chip', x: x + Math.random() * w, y: y + Math.random() * h,
        vx: (Math.random() - 0.5) * 420, vy: -Math.random() * 380 - 60, g: 1100,
        rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 16,
        w: 6 + Math.random() * 12, h: 4 + Math.random() * 8, color: cols[i % cols.length], life: 0.9 + Math.random() * 0.6 });
    }
  }
  function smoke(x, y, n, color, size) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = 40 + Math.random() * 120;
      add({ kind: 'smoke', x: x + Math.cos(a) * 8, y: y + Math.sin(a) * 8, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
        r: (size || 14) + Math.random() * 12, grow: 30, color: color || '#ffffff', life: 0.6 + Math.random() * 0.5 });
    }
  }
  function sparks(x, y, n, color, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = (speed || 300) * (0.4 + Math.random() * 0.8);
      add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 500, color, life: 0.3 + Math.random() * 0.4 });
    }
  }
  function floatText(x, y, str, color, size) {
    add({ kind: 'text', x, y, vy: -70, text: str, color: color || '#fff', size: size || 30, life: 1.3 });
  }

  function fx(e) {
    switch (e.t) {
      case 'break':
        debris(e.x, e.y, e.w, e.h, e.mat, Math.min(18, 6 + ((e.w * e.h) / 400) | 0));
        smoke(e.x + e.w / 2, e.y + e.h / 2, 3, e.mat === 'ice' ? '#e9f7ff' : '#f3e6cf', 10);
        break;
      case 'crack': sparks(e.x, e.y, 6, '#fff3c4', 200); break;
      case 'poof':
        smoke(e.x, e.y, 14, '#ffffff', 16); smoke(e.x, e.y, 6, '#c9c3d8', 12);
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * TAU;
          add({ kind: 'star', x: e.x, y: e.y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220 - 60, g: 300, r: 9, color: '#ffe066', life: 0.8, vr: 6 });
        }
        if (e.cause !== 'boss') floatText(e.x, e.y - 40, '+500', '#ffe066', 32);
        break;
      case 'explode':
        add({ kind: 'ring', x: e.x, y: e.y, r: 10, maxR: e.r * 1.15, color: '#ffd27a', life: 0.45 });
        add({ kind: 'glow', x: e.x, y: e.y, r: e.r, life: 0.35 });
        sparks(e.x, e.y, 30, '#ffb347', 520); sparks(e.x, e.y, 15, '#ff5e3a', 380);
        smoke(e.x, e.y, 14, '#8a7d77', 20);
        shake = Math.max(shake, 16); flash = Math.max(flash, 0.35);
        break;
      case 'helmetOff':
        add({ kind: 'helmet', x: e.x, y: e.y, vx: 160, vy: -420, g: 1200, vr: 9, life: 1.2 });
        floatText(e.x, e.y - 30, 'Klonk!', '#dfe7f0', 30);
        break;
      case 'clank': sparks(e.x, e.y, 8, '#fff6a8', 260); break;
      case 'stick': sparks(e.x, e.y, 5, '#ffffff', 160); break;
      case 'land': if (e.v > 300) smoke(e.x, e.y, 4, '#e8dccb', 8); break;
      case 'thud': smoke(e.x, e.y, 3, '#e8dccb', 6); break;
      case 'bossHit':
        sparks(e.x, e.y, 16, '#d6a6ff', 360); floatText(e.x, e.y - 70, e.dmg > 1 ? 'Volltreffer!' : 'Treffer!', '#f3d9ff', 34);
        shake = Math.max(shake, 7);
        break;
      case 'bossDefeat':
        for (let i = 0; i < 4; i++) setTimeout(() => {
          add({ kind: 'ring', x: e.x, y: e.y, r: 10, maxR: 260, color: '#d6a6ff', life: 0.6 });
          sparks(e.x, e.y, 30, i % 2 ? '#ffe066' : '#d6a6ff', 600);
        }, i * 180);
        smoke(e.x, e.y, 30, '#3d2f5c', 26);
        shake = 22; flash = 0.6;
        break;
      case 'bossLand': smoke(e.x, e.y, 10, '#c9b8e8', 14); shake = Math.max(shake, 6); break;
      case 'bossJump': smoke(e.x, e.y, 6, '#c9b8e8', 10); break;
      case 'summon': smoke(e.x, e.y, 14, '#7b5cb8', 16); break;
      case 'split': sparks(e.x, e.y, 14, '#6ff2e2', 280); break;
      case 'dash': sparks(e.x, e.y, 20, '#fff07a', 420); flash = Math.max(flash, 0.2); break;
      case 'refill': floatText(PLAYER_POS.x + 40, PLAYER_POS.y - 130, 'Nachschub!', '#9ae6b4', 34); break;
    }
  }

  function update(dt) {
    shake = Math.max(0, shake - dt * 40);
    flash = Math.max(0, flash - dt * 1.5);
    for (const p of parts) {
      p.age += dt;
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.kind === 'smoke') { p.vx *= 0.92; p.vy *= 0.92; p.r += p.grow * dt; }
      if (p.kind === 'ring') p.r += (p.maxR - p.r) * Math.min(1, dt * 12);
      if ((p.kind === 'chip' || p.kind === 'helmet') && p.y > GROUND - 3 && p.vy > 0) { p.y = GROUND - 3; p.vy *= -0.3; p.vx *= 0.6; p.vr *= 0.5; }
    }
    parts = parts.filter(p => p.age < p.life);
  }

  function drawParticles(ctx) {
    for (const p of parts) {
      const k = 1 - p.age / p.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, k * 1.5));
      switch (p.kind) {
        case 'chip':
          ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); break;
        case 'smoke':
          ctx.globalAlpha = k * 0.8; circle(ctx, p.x, p.y, p.r); ctx.fillStyle = p.color; ctx.fill(); break;
        case 'spark':
          ctx.strokeStyle = p.color; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke(); break;
        case 'star':
          drawStarShape(ctx, p.x, p.y, p.r, p.rot, p.color, 5); break;
        case 'ring':
          ctx.globalAlpha = k; ctx.lineWidth = 10 * k + 2; ctx.strokeStyle = p.color;
          circle(ctx, p.x, p.y, p.r); ctx.stroke(); break;
        case 'glow': {
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          g.addColorStop(0, 'rgba(255,250,210,1)'); g.addColorStop(0.4, 'rgba(255,170,60,0.85)'); g.addColorStop(1, 'rgba(255,90,30,0)');
          ctx.globalAlpha = k; ctx.fillStyle = g; circle(ctx, p.x, p.y, p.r); ctx.fill(); break;
        }
        case 'helmet':
          ctx.translate(p.x, p.y); ctx.rotate(p.rot); drawHelmetShape(ctx, 0, 6, 1); break;
        case 'text':
          ctx.globalAlpha = Math.min(1, k * 2);
          text(ctx, p.text, p.x, p.y, p.size * (1 + Math.max(0, 0.3 - p.age) ), p.color, { stroke: 'rgba(40,20,60,0.85)' });
          break;
      }
      ctx.restore();
    }
  }

  function drawStarShape(ctx, x, y, r, rot, color, points) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const rad = i % 2 === 0 ? r : r * 0.45, a = i * Math.PI / points - Math.PI / 2;
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.restore();
  }

  // ---------- Hintergrund ----------
  function hills(ctx, color, base, amp, freq, phase) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(view.l - 10, GROUND);
    for (let x = view.l - 10; x <= view.r + 30; x += 20) {
      const y = base - amp * (0.5 + 0.5 * Math.sin(x * freq + phase)) - amp * 0.35 * Math.sin(x * freq * 2.3 + phase * 1.7);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(view.r + 30, GROUND); ctx.closePath(); ctx.fill();
  }

  function cloud(ctx, x, y, s, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 34 * s, 0, TAU); ctx.arc(x + 40 * s, y - 14 * s, 42 * s, 0, TAU);
    ctx.arc(x + 85 * s, y, 32 * s, 0, TAU); ctx.arc(x + 42 * s, y + 10 * s, 34 * s, 0, TAU);
    ctx.fill();
  }

  function bambooStalk(ctx, x, top, wdt, color, nodeColor, t, i) {
    const sway = Math.sin(t * 0.8 + i) * 6;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, GROUND); ctx.quadraticCurveTo(x + sway * 0.3, (GROUND + top) / 2, x + sway, top);
    ctx.lineTo(x + sway + wdt, top); ctx.quadraticCurveTo(x + wdt + sway * 0.3, (GROUND + top) / 2, x + wdt, GROUND);
    ctx.fill();
    ctx.fillStyle = nodeColor;
    for (let y = GROUND - 60; y > top + 20; y -= 70) {
      const k = (GROUND - y) / (GROUND - top), off = sway * k * k;
      ctx.fillRect(x + off - 2, y, wdt + 4, 5);
      if (((y / 70) | 0) % 2 === i % 2) {
        ctx.beginPath(); ctx.ellipse(x + off + wdt + 18, y - 6, 22, 6, -0.5, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawBackground(ctx, theme, t) {
    const th = THEMES[theme];
    const { l, r, t: top, b } = view, span = r - l;
    const g = ctx.createLinearGradient(0, top, 0, GROUND);
    g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(l - 2, top - 2, span + 4, GROUND - top + 4);

    // Sonne oder Mond
    if (theme === 'boss') {
      const mg = ctx.createRadialGradient(1260, 170, 40, 1260, 170, 220);
      mg.addColorStop(0, 'rgba(255,240,200,0.5)'); mg.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = mg; circle(ctx, 1260, 170, 220); ctx.fill();
      ctx.fillStyle = '#fff4d6'; circle(ctx, 1260, 170, 72); ctx.fill();
      ctx.fillStyle = 'rgba(200,180,150,0.35)';
      circle(ctx, 1235, 150, 14); ctx.fill(); circle(ctx, 1285, 195, 10); ctx.fill(); circle(ctx, 1280, 140, 7); ctx.fill();
      for (let i = 0; i < 60; i++) {
        const sx = l + hash(i) * span, sy = top + hash(i + 99) * (420 - top);
        ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i));
        ctx.fillStyle = '#fff'; ctx.fillRect(sx, sy, 2.5, 2.5);
      }
      ctx.globalAlpha = 1;
    } else {
      const sx = theme === 'volcano' ? 380 : 1330, sy = theme === 'volcano' ? 300 : 135, sr = theme === 'volcano' ? 95 : 62;
      const sg = ctx.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * 2.6);
      sg.addColorStop(0, 'rgba(255,250,200,0.75)'); sg.addColorStop(1, 'rgba(255,250,200,0)');
      ctx.fillStyle = sg; circle(ctx, sx, sy, sr * 2.6); ctx.fill();
      ctx.fillStyle = theme === 'volcano' ? '#ffe08a' : theme === 'ice' ? '#fffbe6' : '#fff27a';
      circle(ctx, sx, sy, sr); ctx.fill();
    }

    // Wolken
    const cc = theme === 'boss' ? 'rgba(120,90,170,0.45)' : theme === 'volcano' ? 'rgba(255,220,190,0.55)' : 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 6; i++) {
      const wrap = span + 500;
      const cx = l - 250 + (((i * 431 + t * (10 + i * 4)) % wrap) + wrap) % wrap;
      cloud(ctx, cx, 80 + (i % 3) * 70, 0.7 + (i % 2) * 0.4, cc);
    }

    // Ferne Berge
    if (theme === 'ice') {
      for (let x = Math.floor(l / 260) * 260 - 260; x < r + 260; x += 260) {
        const hgt = 260 + hash(x) * 200, px = x + 130;
        ctx.fillStyle = th.far; ctx.beginPath();
        ctx.moveTo(x - 60, GROUND); ctx.lineTo(px, GROUND - 160 - hgt); ctx.lineTo(x + 320, GROUND); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath();
        const ty = GROUND - 160 - hgt;
        ctx.moveTo(px, ty); ctx.lineTo(px - 55, ty + 80); ctx.lineTo(px - 25, ty + 65); ctx.lineTo(px, ty + 85);
        ctx.lineTo(px + 28, ty + 62); ctx.lineTo(px + 60, ty + 84); ctx.closePath(); ctx.fill();
      }
    } else if (theme === 'volcano') {
      hills(ctx, th.far, 560, 90, 0.004, 1.2);
      ctx.fillStyle = '#5e2f2b'; ctx.beginPath();
      ctx.moveTo(800, GROUND); ctx.lineTo(1080, 330); ctx.lineTo(1220, 330); ctx.lineTo(1520, GROUND); ctx.fill();
      ctx.fillStyle = '#ff7a2f'; ctx.beginPath();
      ctx.moveTo(1080, 330); ctx.lineTo(1220, 330); ctx.lineTo(1200, 360); ctx.lineTo(1170, 345); ctx.lineTo(1150, 400);
      ctx.lineTo(1130, 350); ctx.lineTo(1100, 365); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 5; i++) {
        const k = ((t * 0.25 + i / 5) % 1);
        ctx.globalAlpha = 0.45 * (1 - k); ctx.fillStyle = '#5b4a4a';
        circle(ctx, 1150 + Math.sin(k * 6 + i) * 30, 320 - k * 260, 30 + k * 60); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (theme === 'boss') {
      hills(ctx, th.far, 560, 80, 0.004, 0.4);
      // Pagode
      ctx.fillStyle = '#1c1233';
      const px = 420;
      ctx.fillRect(px - 8, 300, 16, 40);
      for (let i = 0; i < 4; i++) {
        const y = 340 + i * 85, wd = 110 + i * 40;
        ctx.beginPath(); ctx.moveTo(px - wd, y + 20); ctx.quadraticCurveTo(px, y - 15, px + wd, y + 20); ctx.lineTo(px + wd - 30, y + 30); ctx.lineTo(px - wd + 30, y + 30); ctx.fill();
        ctx.fillRect(px - wd * 0.6, y + 30, wd * 1.2, 55);
        ctx.fillStyle = 'rgba(255,200,90,0.8)';
        ctx.fillRect(px - 14, y + 45, 10, 18); ctx.fillRect(px + 6, y + 45, 10, 18);
        ctx.fillStyle = '#1c1233';
      }
    } else {
      hills(ctx, th.far, 560, 110, 0.0045, 0.8);
    }

    hills(ctx, th.mid, 690, 60, 0.007, 2.1);

    // Deko
    if (theme === 'bamboo') {
      for (let i = 0; i < 14; i++) {
        const x = l + (i / 14) * span + hash(i) * 60;
        if (x > 620 && x < 1580) continue; // Platz für die Bauwerke frei lassen
        bambooStalk(ctx, x, 120 + hash(i + 7) * 200, 16, 'rgba(78,160,70,0.85)', 'rgba(50,120,50,0.9)', t, i);
      }
    } else if (theme === 'ice') {
      for (let i = 0; i < 8; i++) {
        const x = l + (i / 8) * span + hash(i) * 80;
        if (x > 620 && x < 1580) continue;
        const s = 0.8 + hash(i + 3) * 0.5;
        ctx.fillStyle = '#4f7f68';
        for (let k = 0; k < 3; k++) {
          ctx.beginPath(); ctx.moveTo(x, GROUND - 150 * s + k * 40 * s);
          ctx.lineTo(x - (45 - k * -8) * s, GROUND - 60 * s + k * 25 * s); ctx.lineTo(x + (45 - k * -8) * s, GROUND - 60 * s + k * 25 * s); ctx.fill();
        }
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.moveTo(x, GROUND - 150 * s); ctx.lineTo(x - 18 * s, GROUND - 118 * s); ctx.lineTo(x + 18 * s, GROUND - 118 * s); ctx.fill();
      }
    }

    // Boden
    ctx.fillStyle = th.dirt; ctx.fillRect(l - 2, GROUND, span + 4, b - GROUND + 4);
    ctx.fillStyle = th.dirt2;
    for (let i = 0; i < 40; i++) {
      const x = l + hash(i + 50) * span, y = GROUND + 30 + hash(i + 80) * 80;
      ellipse(ctx, x, y, 10 + hash(i) * 14, 5 + hash(i + 1) * 5); ctx.fill();
    }
    ctx.fillStyle = th.grass2; ctx.fillRect(l - 2, GROUND, span + 4, 16);
    ctx.fillStyle = th.ground; ctx.fillRect(l - 2, GROUND - 4, span + 4, 14);
    for (let x = Math.floor(l / 28) * 28; x < r + 28; x += 28) { circle(ctx, x, GROUND + 6, 12); ctx.fill(); }
    if (theme === 'volcano') {
      ctx.fillStyle = '#ff8a3d';
      for (let i = 0; i < 6; i++) {
        const x = l + hash(i + 200) * span;
        ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3 + i);
        rr(ctx, x, GROUND + 40 + hash(i) * 40, 40 + hash(i + 3) * 60, 7, 4); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Wetter
    if (theme === 'bamboo') {
      ctx.fillStyle = '#ffc1dc';
      for (let i = 0; i < 18; i++) {
        const x = l + ((hash(i) * span + t * (30 + hash(i + 1) * 30)) % span);
        const y = top + ((hash(i + 2) * 900 + t * (40 + hash(i + 3) * 30)) % (GROUND - top));
        ctx.save(); ctx.translate(x + Math.sin(t * 2 + i) * 15, y); ctx.rotate(t * 2 + i);
        ellipse(ctx, 0, 0, 5, 3); ctx.fill(); ctx.restore();
      }
    } else if (theme === 'ice') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 70; i++) {
        const x = l + ((hash(i) * span + Math.sin(t + i) * 20 + t * 15) % span);
        const y = top + ((hash(i + 9) * 1000 + t * (50 + hash(i + 4) * 50)) % (b - top));
        circle(ctx, x, y, 1.5 + hash(i + 5) * 2.5); ctx.fill();
      }
    } else if (theme === 'volcano') {
      for (let i = 0; i < 30; i++) {
        const x = l + ((hash(i) * span + Math.sin(t + i) * 25) % span);
        const y = GROUND - ((hash(i + 9) * 800 + t * (40 + hash(i + 4) * 60)) % (GROUND - top));
        ctx.fillStyle = i % 2 ? '#ffb347' : '#ff6a3d';
        ctx.globalAlpha = 0.8; circle(ctx, x, y, 2 + hash(i + 5) * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      for (let i = 0; i < 16; i++) {
        const x = l + ((hash(i) * span + Math.sin(t * 0.5 + i) * 40) % span);
        const y = 300 + hash(i + 9) * 450 + Math.sin(t + i * 2) * 20;
        ctx.globalAlpha = 0.4 + 0.5 * Math.abs(Math.sin(t * 1.5 + i));
        ctx.fillStyle = '#e9d8ff'; circle(ctx, x, y, 3); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawPlayerRock(ctx, theme) {
    const th = THEMES[theme];
    ctx.fillStyle = th.rock2;
    ctx.beginPath();
    ctx.moveTo(85, GROUND + 6); ctx.quadraticCurveTo(88, GROUND - 52, 130, GROUND - 58);
    ctx.lineTo(205, GROUND - 60); ctx.quadraticCurveTo(250, GROUND - 52, 252, GROUND + 6); ctx.fill();
    ctx.fillStyle = th.rock;
    ctx.beginPath();
    ctx.moveTo(95, GROUND - 20); ctx.quadraticCurveTo(98, GROUND - 52, 132, GROUND - 58);
    ctx.lineTo(203, GROUND - 60); ctx.quadraticCurveTo(240, GROUND - 52, 242, GROUND - 22);
    ctx.quadraticCurveTo(170, GROUND - 34, 95, GROUND - 20); ctx.fill();
    ctx.fillStyle = th.ground; rr(ctx, 120, GROUND - 64, 95, 10, 5); ctx.fill();
  }

  // ---------- Blöcke ----------
  function drawBlock(ctx, b, theme) {
    const { x, y, w, h } = b;
    ctx.save();
    switch (b.mat) {
      case 'wood': {
        const g = ctx.createLinearGradient(x, y, h > w ? x + w : x, h > w ? y : y + h);
        g.addColorStop(0, '#f6cf78'); g.addColorStop(0.5, '#e2ae55'); g.addColorStop(1, '#c58a38');
        rr(ctx, x, y, w, h, 6); ctx.fillStyle = g; ctx.fill();
        ctx.fillStyle = '#9b6a2a';
        if (h > w) { for (let yy = y + 30; yy < y + h - 8; yy += 34) ctx.fillRect(x + 1, yy, w - 2, 4); }
        else { for (let xx = x + 36; xx < x + w - 8; xx += 40) ctx.fillRect(xx, y + 1, 4, h - 2); }
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        if (h > w) ctx.fillRect(x + 4, y + 4, 4, h - 8); else ctx.fillRect(x + 4, y + 4, w - 8, 3);
        rr(ctx, x, y, w, h, 6); ctx.lineWidth = 3; ctx.strokeStyle = '#7d5220'; ctx.stroke();
        break;
      }
      case 'ice': {
        rr(ctx, x, y, w, h, 5); ctx.fillStyle = 'rgba(185,230,255,0.9)'; ctx.fill();
        ctx.save(); rr(ctx, x, y, w, h, 5); ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x + 4, y + Math.min(h, 30)); ctx.lineTo(x + Math.min(w, 30), y + 4); ctx.stroke();
        ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 8, y + Math.min(h, 46)); ctx.lineTo(x + Math.min(w, 46), y + 8); ctx.stroke();
        ctx.fillStyle = 'rgba(120,190,240,0.35)'; ctx.fillRect(x, y + h * 0.6, w, h * 0.4);
        ctx.restore();
        rr(ctx, x, y, w, h, 5); ctx.lineWidth = 3; ctx.strokeStyle = '#4fa3dc'; ctx.stroke();
        break;
      }
      case 'stone': {
        const g = ctx.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, '#b9c1ca'); g.addColorStop(1, '#8c96a1');
        rr(ctx, x, y, w, h, 7); ctx.fillStyle = g; ctx.fill();
        ctx.fillStyle = 'rgba(70,80,90,0.35)';
        const n = Math.max(2, ((w * h) / 700) | 0);
        for (let i = 0; i < n; i++) { circle(ctx, x + 6 + hash(b.id * 13 + i) * (w - 12), y + 6 + hash(b.id * 7 + i + 3) * (h - 12), 2 + hash(i + b.id) * 3); ctx.fill(); }
        rr(ctx, x, y, w, h, 7); ctx.lineWidth = 3; ctx.strokeStyle = '#59636e'; ctx.stroke();
        break;
      }
      case 'barrel': {
        rr(ctx, x, y, w, h, 12); ctx.fillStyle = '#e53e3e'; ctx.fill();
        ctx.fillStyle = '#9b2c2c'; ctx.fillRect(x, y + h * 0.2, w, 6); ctx.fillRect(x, y + h * 0.8 - 6, w, 6);
        ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x + 6, y + 6, 5, h - 12);
        ctx.fillStyle = '#ffd93d'; circle(ctx, x + w / 2, y + h / 2, 12); ctx.fill();
        text(ctx, '!', x + w / 2, y + h / 2 + 1, 18, '#9b2c2c');
        rr(ctx, x, y, w, h, 12); ctx.lineWidth = 3; ctx.strokeStyle = '#7a1f1f'; ctx.stroke();
        break;
      }
      case 'rock': {
        const th = THEMES[theme];
        rr(ctx, x, y, w, h, 10); ctx.fillStyle = th.rock2; ctx.fill();
        ctx.fillStyle = th.rock; rr(ctx, x + 6, y + 6, w - 12, h * 0.5, 8); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        for (let i = 0; i < 5; i++) { ellipse(ctx, x + 15 + hash(b.id + i) * (w - 30), y + 30 + hash(b.id + i + 9) * (h - 40), 12, 6); ctx.fill(); }
        ctx.fillStyle = th.ground; rr(ctx, x - 3, y - 4, w + 6, 12, 6); ctx.fill();
        break;
      }
    }
    if (b.hp < b.maxHp && !b.fixed) {
      ctx.strokeStyle = 'rgba(40,20,10,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath();
      const cx = x + w / 2, cy = y + h / 2;
      ctx.moveTo(cx - w * 0.3, cy - h * 0.3); ctx.lineTo(cx - 3, cy + 2); ctx.lineTo(cx + 5, cy - 6); ctx.lineTo(cx + w * 0.3, cy + h * 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- Ninjas ----------
  function drawHelmetShape(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#8f9cab'; ctx.beginPath(); ctx.arc(0, 0, 25, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#6b7786'; rr(ctx, -28, -3, 56, 8, 4); ctx.fill();
    ctx.fillStyle = '#ffd93d';
    ctx.beginPath(); ctx.moveTo(-6, -22); ctx.quadraticCurveTo(-22, -40, -26, -52); ctx.quadraticCurveTo(-12, -38, -1, -26); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, -22); ctx.quadraticCurveTo(22, -40, 26, -52); ctx.quadraticCurveTo(12, -38, 1, -26); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(-8, -12, 6, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawNinja(ctx, x, y, s, o) {
    const t = o.t || 0, f = o.facing || 1, seed = o.seed || 0;
    const bob = Math.sin(t * 3 + seed) * 1.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ellipse(ctx, 0, 0, 26 * s, 6 * s); ctx.fill();
    ctx.scale(s * f, s);
    if (o.squash) ctx.scale(1 + o.squash, 1 - o.squash);
    const body = o.body, dark = o.dark, band = o.band;

    ctx.fillStyle = dark; ellipse(ctx, -11, -5, 10, 6); ctx.fill(); ellipse(ctx, 11, -5, 10, 6); ctx.fill();
    if (!o.player) { ctx.fillStyle = dark; ellipse(ctx, -21, -30 + Math.sin(t * 3 + seed) * 2, 7, 10); ctx.fill(); }
    ctx.fillStyle = body; ellipse(ctx, 0, -30 + bob * 0.3, 23, 25); ctx.fill();
    ctx.save(); ellipse(ctx, 0, -30 + bob * 0.3, 23, 25); ctx.clip();
    ctx.fillStyle = band; ctx.fillRect(-30, -31 + bob * 0.3, 60, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ellipse(ctx, -8, -40, 8, 12); ctx.fill();
    ctx.restore();

    // Stirnband-Bänder
    ctx.strokeStyle = band; ctx.lineWidth = 5; ctx.lineCap = 'round';
    const wv = Math.sin(t * 9 + seed) * 5;
    ctx.beginPath(); ctx.moveTo(-18, -72 + bob); ctx.quadraticCurveTo(-32, -76 + bob, -44, -68 + wv); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-18, -70 + bob); ctx.quadraticCurveTo(-30, -62 + bob, -40, -56 + wv * 0.8); ctx.stroke();

    ctx.fillStyle = body; circle(ctx, 0, -62 + bob, 22); ctx.fill();
    ctx.save(); circle(ctx, 0, -62 + bob, 22); ctx.clip();
    ctx.fillStyle = band; ctx.fillRect(-25, -81 + bob, 50, 8);
    ctx.restore();
    ctx.fillStyle = '#ffd9b3'; rr(ctx, -17, -70 + bob, 34, 15, 7.5); ctx.fill();

    const blink = (Math.sin(t * 1.3 + seed * 3) > 0.985) ? 0.15 : 1;
    ctx.fillStyle = '#fff';
    ellipse(ctx, -6.5, -62.5 + bob, 5, 5 * blink); ctx.fill(); ellipse(ctx, 7, -62.5 + bob, 5, 5 * blink); ctx.fill();
    if (blink > 0.5) {
      ctx.fillStyle = o.eye || '#1a1a2e';
      circle(ctx, -5, -62 + bob, 2.8); ctx.fill(); circle(ctx, 8.5, -62 + bob, 2.8); ctx.fill();
      ctx.fillStyle = '#fff'; circle(ctx, -4, -63.5 + bob, 1); ctx.fill(); circle(ctx, 9.5, -63.5 + bob, 1); ctx.fill();
    }
    if (o.evil) {
      ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-13, -71 + bob); ctx.lineTo(-2, -67 + bob); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, -67 + bob); ctx.lineTo(14, -71 + bob); ctx.stroke();
    }
    if (o.helmet) drawHelmetShape(ctx, 0, -76 + bob, 1);
    if (o.crown) {
      ctx.fillStyle = '#ffd93d';
      ctx.beginPath(); ctx.moveTo(-16, -82 + bob); ctx.lineTo(-18, -100 + bob); ctx.lineTo(-8, -90 + bob); ctx.lineTo(0, -106 + bob);
      ctx.lineTo(8, -90 + bob); ctx.lineTo(18, -100 + bob); ctx.lineTo(16, -82 + bob); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e53e3e'; circle(ctx, 0, -92 + bob, 3); ctx.fill();
    }

    // Arm
    if (o.player) {
      ctx.save(); ctx.translate(6, -42 + bob * 0.3);
      ctx.rotate(-(o.aim || 0) - (o.swing || 0));
      ctx.fillStyle = body; rr(ctx, -2, -5.5, 26, 11, 5.5); ctx.fill();
      ctx.fillStyle = dark; circle(ctx, 26, 0, 7); ctx.fill();
      if (o.holding) drawShurikenShape(ctx, 32, 0, 10, t * 2, o.holding.color, null);
      ctx.restore();
    } else {
      ctx.fillStyle = dark; ellipse(ctx, 20, -30 + Math.sin(t * 3 + seed + 1) * 2, 7, 10); ctx.fill();
    }
    if (o.flash > 0) {
      ctx.globalAlpha = Math.min(0.8, o.flash * 2.5); ctx.fillStyle = '#ffffff';
      ellipse(ctx, 0, -30, 24, 26); ctx.fill(); circle(ctx, 0, -62 + bob, 23); ctx.fill();
    }
    ctx.restore();
  }

  function drawShurikenShape(ctx, x, y, r, rot, color, glow) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 16; }
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 === 0 ? r : r * 0.36, a = i * Math.PI / 4;
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    ctx.shadowBlur = 0; ctx.lineWidth = Math.max(1.5, r * 0.12); ctx.strokeStyle = 'rgba(30,30,50,0.55)'; ctx.stroke();
    circle(ctx, 0, 0, r * 0.18); ctx.fillStyle = '#2d3748'; ctx.fill();
    ctx.restore();
  }

  function typeInfo(id) { return SHURIKEN_TYPES.find(s => s.id === id); }

  function drawProjectile(ctx, p) {
    const info = typeInfo(p.type);
    ctx.save();
    if (p.dead) ctx.globalAlpha = Math.max(0, Math.min(1, p.fade));
    if (!p.dead && p.trail.length > 1) {
      ctx.lineCap = 'round';
      for (let i = 1; i < p.trail.length; i++) {
        const k = i / p.trail.length;
        ctx.strokeStyle = p.dash ? `rgba(255,240,120,${k})` : p.type === 'fire' ? `rgba(255,140,50,${k * 0.8})` : `rgba(255,255,255,${k * 0.5})`;
        ctx.lineWidth = (p.dash ? 14 : p.type === 'fire' ? 10 : 5) * k;
        ctx.beginPath(); ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y); ctx.lineTo(p.trail[i].x, p.trail[i].y); ctx.stroke();
      }
    }
    drawShurikenShape(ctx, p.x, p.y, p.r * (p.dash ? 1.25 : 1), p.rot, info.color, p.dead ? null : info.glow);
    ctx.restore();
  }

  function drawBoss(ctx, bo, t) {
    if (bo.dead) return;
    const cx = bo.x, cy = bo.y - 65;
    const ag = ctx.createRadialGradient(cx, cy, 20, cx, cy, 120);
    ag.addColorStop(0, 'rgba(180,120,255,0.45)'); ag.addColorStop(1, 'rgba(180,120,255,0)');
    ctx.fillStyle = ag; circle(ctx, cx, cy, 120 + Math.sin(t * 4) * 8); ctx.fill();
    const shakeX = bo.warn ? Math.sin(t * 60) * 3 : 0;
    drawNinja(ctx, bo.x + shakeX, bo.y, 2.1, { body: '#241a3d', dark: '#120c22', band: '#b57bff', evil: true, crown: true,
      facing: -1, t, seed: 2, flash: bo.hurt, eye: '#e53e3e', squash: bo.jump ? -0.08 : 0 });
    // Lebensbalken
    const bw = 170, bx = bo.x - bw / 2, by = bo.y - 235;
    panel(ctx, bx - 6, by - 6, bw + 12, 30, { fill: 'rgba(20,10,40,0.75)', r: 10 });
    rr(ctx, bx, by, bw, 18, 8); ctx.fillStyle = '#3d2f5c'; ctx.fill();
    const k = bo.hp / bo.maxHp;
    if (k > 0) { rr(ctx, bx, by, bw * k, 18, 8); ctx.fillStyle = k > 0.5 ? '#b57bff' : k > 0.25 ? '#ff9f43' : '#ff5e5e'; ctx.fill(); }
    text(ctx, 'Schattenmeister', bo.x, by - 18, 20, '#f3e8ff', { stroke: 'rgba(20,10,40,0.8)' });
    if (bo.warn && !bo.jump) text(ctx, '!', bo.x + 70, bo.y - 170, 46, '#ffe066', { stroke: '#4a2a00' });
  }

  function drawBubble(ctx, x, y, str) {
    ctx.font = `bold 20px ${FONT}`;
    const tw = ctx.measureText(str).width + 26;
    const bx = Math.min(W - tw - 10, Math.max(10, x - tw / 2)), by = y - 46;
    panel(ctx, bx, by, tw, 36, { fill: '#ffffff', r: 14, stroke: '#2d2440', lw: 2.5 });
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - 8, by + 34); ctx.lineTo(x + 2, by + 48); ctx.lineTo(x + 10, by + 34); ctx.fill();
    text(ctx, str, bx + tw / 2, by + 19, 20, '#2d2440');
  }

  // ---------- Spielwelt ----------
  function drawWorld(ctx, game) {
    const w = game.world, t = game.time;
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawBackground(ctx, w.theme, t);
    drawPlayerRock(ctx, w.theme);
    for (const b of w.blocks) if (!b.dead && b.fixed) drawBlock(ctx, b, w.theme);
    for (const b of w.blocks) if (!b.dead && !b.fixed) drawBlock(ctx, b, w.theme);
    for (const e of w.enemies) {
      if (e.dead) continue;
      drawNinja(ctx, e.x, e.y, 1, { body: '#2e2a3f', dark: '#16131f', band: '#e53e3e', evil: true, helmet: e.helmet,
        facing: e.move ? -e.dir : -1, t, seed: e.seed, flash: e.hurt, squash: e.falling ? -0.06 : 0 });
    }
    if (w.boss) drawBoss(ctx, w.boss, t);

    // Spieler
    const info = typeInfo(game.type);
    const aiming = w.phase === 'aim' && !w.result;
    const swing = game.throwT > 0 ? Math.sin((1 - game.throwT / 0.3) * Math.PI) * 1.2 : 0;
    drawNinja(ctx, PLAYER_POS.x, PLAYER_POS.y, 1.1, { body: '#2f6fd6', dark: '#1d3f7a', band: '#ff4d4d', player: true,
      aim: game.angle * Math.PI / 180, swing: -swing, t, seed: 0, holding: aiming && w.ammo[game.type] > 0 ? info : null });

    // Ziellinie
    if (aiming && w.ammo[game.type] > 0) {
      const pts = Physics.preview(game.angle, game.power, 0.85);
      for (let i = 2; i < pts.length; i += 3) {
        const k = 1 - i / pts.length;
        ctx.globalAlpha = 0.25 + 0.75 * k;
        ctx.fillStyle = '#ffffff'; circle(ctx, pts[i].x, pts[i].y, 3 + 4 * k); ctx.fill();
        ctx.strokeStyle = 'rgba(40,30,70,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    for (const p of w.projectiles) drawProjectile(ctx, p);
    drawParticles(ctx);

    for (const bb of game.bubbles) {
      const e = w.enemies.find(en => en.id === bb.id && !en.dead);
      if (e) drawBubble(ctx, e.x, e.y - 82, bb.text);
      else if (bb.id === 'boss' && w.boss && !w.boss.dead) drawBubble(ctx, w.boss.x, w.boss.y - 250, bb.text);
    }
    ctx.restore();

    if (flash > 0) {
      ctx.fillStyle = `rgba(255,245,220,${flash})`;
      ctx.fillRect(view.l, view.t, view.r - view.l, view.b - view.t);
    }
  }

  // ---------- Anzeige (HUD) ----------
  function drawHUD(ctx, game) {
    const w = game.world, L = LEVELS[game.level];
    // oben links
    panel(ctx, 20, 18, 430, 66, { fill: 'rgba(255,255,255,0.85)' });
    text(ctx, `Level ${game.level + 1}`, 42, 40, 18, '#7b6aa8', { align: 'left' });
    text(ctx, L.name, 42, 64, 26, '#2d2440', { align: 'left' });
    text(ctx, WORLD_NAMES[L.theme], 430, 40, 16, '#9a8cc4', { align: 'right' });

    // oben rechts
    const alive = Physics.aliveEnemies(w) + (w.boss && !w.boss.dead ? 1 : 0);
    panel(ctx, W - 380, 18, 360, 66, { fill: 'rgba(255,255,255,0.85)' });
    drawNinja(ctx, W - 345, 72, 0.5, { body: '#2e2a3f', dark: '#16131f', band: '#e53e3e', evil: true, t: game.time, seed: 1 });
    text(ctx, `× ${alive}`, W - 318, 52, 28, '#2d2440', { align: 'left' });
    text(ctx, 'Punkte', W - 40, 36, 16, '#7b6aa8', { align: 'right' });
    text(ctx, String(w.score), W - 40, 62, 30, '#2d2440', { align: 'right' });

    // Hinweis
    if (game.hintT > 0 && L.hint) {
      ctx.save(); ctx.globalAlpha = Math.min(1, game.hintT);
      ctx.font = `bold 24px ${FONT}`;
      const tw = Math.min(W - 80, ctx.measureText(L.hint).width + 60);
      panel(ctx, W / 2 - tw / 2, 100, tw, 52, { fill: 'rgba(45,36,64,0.88)', r: 26 });
      text(ctx, L.hint, W / 2, 127, 24, '#ffffff');
      ctx.restore();
    }

    // Spezialkraft-Hinweis im Flug
    if (w.phase === 'flying') {
      const p = w.projectiles.find(q => !q.dead && !q.used && q.type !== 'normal');
      if (p) {
        const info = typeInfo(p.type);
        const pulse = 1 + Math.sin(game.time * 10) * 0.05;
        ctx.save(); ctx.translate(W / 2, 190); ctx.scale(pulse, pulse);
        panel(ctx, -170, -26, 340, 52, { fill: info.color, r: 26, stroke: 'rgba(45,36,64,0.6)' });
        text(ctx, info.special, 0, 1, 26, '#2d2440');
        ctx.restore();
      }
    }

    // Kraft und Winkel
    const mx = 34, my = 470, mh = 280;
    panel(ctx, mx - 10, my - 46, 64, mh + 92, { fill: 'rgba(255,255,255,0.8)', r: 16 });
    text(ctx, 'Kraft', mx + 22, my - 26, 16, '#7b6aa8');
    rr(ctx, mx, my, 44, mh, 12); ctx.fillStyle = '#e7e2f3'; ctx.fill();
    const g = ctx.createLinearGradient(0, my + mh, 0, my);
    g.addColorStop(0, '#48bb78'); g.addColorStop(0.6, '#f6e05e'); g.addColorStop(1, '#f56565');
    const ph = mh * game.power / 100;
    rr(ctx, mx, my + mh - ph, 44, ph, 12); ctx.fillStyle = g; ctx.fill();
    text(ctx, `${Math.round(game.power)}%`, mx + 22, my + mh + 26, 18, '#2d2440');
    text(ctx, `${Math.round(game.angle)}°`, PLAYER_POS.x + 70, PLAYER_POS.y - 150, 22, '#ffffff', { stroke: 'rgba(40,30,70,0.7)' });

    // Shurikan-Auswahl
    const slotW = 128, gap = 14, total = SHURIKEN_TYPES.length * slotW + (SHURIKEN_TYPES.length - 1) * gap;
    let sx = W / 2 - total / 2;
    const sy = 816;
    for (const info of SHURIKEN_TYPES) {
      const n = w.ammo[info.id], sel = game.type === info.id, avail = LEVELS[game.level].ammo[info.id] !== undefined || n > 0;
      ctx.save();
      if (!avail) ctx.globalAlpha = 0.35; else if (n === 0) ctx.globalAlpha = 0.55;
      panel(ctx, sx, sy, slotW, 70, { fill: sel ? '#fff7d6' : 'rgba(255,255,255,0.85)', r: 16, stroke: sel ? '#f6ad55' : null, lw: 4 });
      drawShurikenShape(ctx, sx + 34, sy + 35, 20, sel ? game.time * 3 : 0.3, info.color, sel ? info.glow : null);
      text(ctx, avail ? `× ${n}` : '–', sx + 64, sy + 28, 24, '#2d2440', { align: 'left' });
      text(ctx, info.name, sx + 64, sy + 52, 14, '#7b6aa8', { align: 'left' });
      rr(ctx, sx + 6, sy + 6, 22, 22, 6); ctx.fillStyle = '#2d2440'; ctx.fill();
      text(ctx, info.key, sx + 17, sy + 18, 15, '#fff');
      ctx.restore();
      sx += slotW + gap;
    }

    text(ctx, 'R = Neustart   P = Pause   M = Ton   F = Vollbild', W - 24, 872, 15, 'rgba(255,255,255,0.75)', { align: 'right' });
    if (game.toast && game.toast.t > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(1, game.toast.t * 2);
      ctx.font = `bold 22px ${FONT}`;
      const tw = ctx.measureText(game.toast.text).width + 60;
      panel(ctx, W / 2 - tw / 2, 240, tw, 46, { fill: 'rgba(45,36,64,0.9)', r: 23 });
      text(ctx, game.toast.text, W / 2, 264, 22, '#fff');
      ctx.restore();
    }
  }

  // ---------- Menüs ----------
  function dim(ctx, a) { ctx.fillStyle = `rgba(25,15,45,${a})`; ctx.fillRect(view.l, view.t, view.r - view.l, view.b - view.t); }

  function keyCap(ctx, x, y, label, wdt) {
    const kw = wdt || Math.max(44, label.length * 13 + 22);
    rr(ctx, x, y + 4, kw, 40, 9); ctx.fillStyle = '#5b4b8a'; ctx.fill();
    rr(ctx, x, y, kw, 40, 9); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#5b4b8a'; ctx.stroke();
    text(ctx, label, x + kw / 2, y + 21, 18, '#2d2440');
    return kw;
  }

  function drawTitle(ctx, game) {
    const t = game.time;
    drawBackground(ctx, 'bamboo', t);
    drawPlayerRock(ctx, 'bamboo');
    drawNinja(ctx, PLAYER_POS.x, PLAYER_POS.y, 1.1, { body: '#2f6fd6', dark: '#1d3f7a', band: '#ff4d4d', player: true,
      aim: 0.6 + Math.sin(t * 2) * 0.15, t, holding: SHURIKEN_TYPES[0] });
    drawNinja(ctx, 1380, GROUND, 1.2, { body: '#2e2a3f', dark: '#16131f', band: '#e53e3e', evil: true, facing: -1, t, seed: 3 });
    drawNinja(ctx, 1480, GROUND, 1.0, { body: '#2e2a3f', dark: '#16131f', band: '#e53e3e', evil: true, helmet: true, facing: -1, t, seed: 5 });
    for (let i = 0; i < 4; i++) {
      const a = t * 0.8 + i * Math.PI / 2;
      drawShurikenShape(ctx, W / 2 + Math.cos(a) * 470, 230 + Math.sin(a) * 60, 22, t * 6 + i, SHURIKEN_TYPES[i].color, SHURIKEN_TYPES[i].glow);
    }
    const s = 1 + Math.sin(t * 2.2) * 0.02;
    ctx.save(); ctx.translate(W / 2, 220); ctx.scale(s, s);
    text(ctx, 'SHURIKEN', 0, -50, 120, '#ffe066', { stroke: '#2d2440', sw: 22 });
    text(ctx, 'NINJA', 0, 70, 130, '#ff5e5e', { stroke: '#2d2440', sw: 22 });
    ctx.restore();

    panel(ctx, W / 2 - 360, 420, 720, 290, { fill: 'rgba(255,255,255,0.9)', r: 26 });
    text(ctx, 'So spielst du', W / 2, 455, 28, '#2d2440');
    const rows = [
      [['↑', '↓'], 'Zielen (mit Shift ganz genau)'],
      [['←', '→'], 'Wurfkraft einstellen'],
      [['Leertaste'], 'Werfen – und im Flug: Spezialkraft!'],
      [['1', '2', '3', '4'], 'Shurikan auswählen'],
    ];
    let y = 485;
    for (const [keys, desc] of rows) {
      let x = W / 2 - 320;
      for (const k of keys) x += keyCap(ctx, x, y, k) + 8;
      text(ctx, desc, W / 2 - 80, y + 21, 22, '#4a3d6b', { align: 'left' });
      y += 52;
    }
    const pulse = 0.75 + 0.25 * Math.sin(t * 5);
    ctx.save(); ctx.globalAlpha = pulse;
    text(ctx, 'Drücke ENTER zum Starten!', W / 2, 760, 38, '#ffffff', { stroke: '#2d2440', sw: 8 });
    ctx.restore();
  }

  function drawSelect(ctx, game) {
    const t = game.time;
    drawBackground(ctx, LEVELS[game.cursor].theme, t);
    dim(ctx, 0.35);
    text(ctx, 'Wähle ein Level', W / 2, 110, 64, '#ffe066', { stroke: '#2d2440', sw: 14 });
    const cols = 5, tw = 220, th = 190, gap = 34;
    const x0 = W / 2 - (cols * tw + (cols - 1) * gap) / 2, y0 = 200;
    const tcol = { bamboo: '#7ccf52', ice: '#8fd0f5', volcano: '#ff8a5c', boss: '#b57bff' };
    LEVELS.forEach((L, i) => {
      const cx = x0 + (i % cols) * (tw + gap), cy = y0 + Math.floor(i / cols) * (th + gap);
      const locked = i >= game.unlocked, sel = i === game.cursor;
      ctx.save();
      if (sel) { ctx.translate(cx + tw / 2, cy + th / 2); ctx.scale(1.07, 1.07); ctx.translate(-(cx + tw / 2), -(cy + th / 2)); }
      panel(ctx, cx, cy, tw, th, { fill: locked ? 'rgba(90,80,120,0.85)' : 'rgba(255,255,255,0.95)', r: 22, stroke: sel ? '#ffe066' : null, lw: 6 });
      rr(ctx, cx, cy, tw, 44, 22); ctx.fillStyle = locked ? '#5a5078' : tcol[L.theme]; ctx.fill();
      ctx.fillRect(cx, cy + 22, tw, 22);
      text(ctx, WORLD_NAMES[L.theme], cx + tw / 2, cy + 23, 18, '#fff', { stroke: 'rgba(0,0,0,0.25)', sw: 4 });
      if (locked) {
        ctx.fillStyle = '#cfc6e8';
        rr(ctx, cx + tw / 2 - 22, cy + 95, 44, 36, 7); ctx.fill();
        ctx.strokeStyle = '#cfc6e8'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(cx + tw / 2, cy + 95, 15, Math.PI, 0); ctx.stroke();
      } else {
        text(ctx, String(i + 1), cx + tw / 2, cy + 98, 60, L.boss ? '#7b3fd6' : '#2d2440');
        text(ctx, L.name, cx + tw / 2, cy + 155, 18, '#5b4b8a');
      }
      ctx.restore();
    });
    const L = LEVELS[game.cursor];
    const msg = game.cursor >= game.unlocked ? 'Dieses Level ist noch gesperrt – schaffe erst die anderen!' : `Level ${game.cursor + 1}: ${L.name}`;
    text(ctx, msg, W / 2, 680, 28, '#ffffff', { stroke: '#2d2440', sw: 7 });
    let x = W / 2 - 330;
    x += keyCap(ctx, x, 740, '← → ↑ ↓') + 10; text(ctx, 'Auswählen', x, 761, 22, '#fff', { align: 'left', stroke: '#2d2440', sw: 6 }); x += 150;
    x += keyCap(ctx, x, 740, 'Enter') + 10; text(ctx, 'Spielen', x, 761, 22, '#fff', { align: 'left', stroke: '#2d2440', sw: 6 }); x += 120;
    x += keyCap(ctx, x, 740, 'Esc') + 10; text(ctx, 'Zurück', x, 761, 22, '#fff', { align: 'left', stroke: '#2d2440', sw: 6 });
  }

  function overlay(ctx, game, title, color, lines, keys, extra) {
    dim(ctx, 0.5);
    const pw = 700, ph = 380, px = W / 2 - pw / 2, py = H / 2 - ph / 2 - 20;
    const pop = Math.min(1, (game.overlayT || 0) * 4);
    const s = 0.8 + 0.2 * (1 - Math.pow(1 - pop, 3));
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
    panel(ctx, px, py, pw, ph, { fill: 'rgba(255,255,255,0.96)', r: 30 });
    text(ctx, title, W / 2, py + 70, 58, color, { stroke: '#2d2440', sw: 12 });
    if (extra) extra(py);
    let y = py + (extra ? 185 : 165);
    for (const ln of lines) { text(ctx, ln, W / 2, y, 28, '#4a3d6b'); y += 44; }
    let total = 0;
    ctx.font = `bold 22px ${FONT}`;
    for (const [k, d] of keys) total += Math.max(44, k.length * 13 + 22) + 10 + ctx.measureText(d).width + 34;
    let x = W / 2 - total / 2;
    for (const [k, d] of keys) {
      x += keyCap(ctx, x, py + ph - 78, k) + 10;
      text(ctx, d, x, py + ph - 57, 22, '#2d2440', { align: 'left' });
      x += ctx.measureText(d).width + 34;
    }
    ctx.restore();
  }

  function drawOverlay(ctx, game) {
    const w = game.world;
    if (game.state === 'pause') {
      overlay(ctx, game, 'Pause', '#ffe066', ['Kurz durchatmen, Ninja!'], [['P', 'Weiter'], ['R', 'Neustart'], ['L', 'Levelauswahl']]);
    } else if (game.state === 'win') {
      const wi = game.winInfo;
      const last = game.level === LEVELS.length - 1;
      overlay(ctx, game, last ? 'Boss besiegt!' : 'Geschafft!', '#ffe066',
        [`Punkte: ${wi.score}`, wi.bonus ? `Bonus für übrige Shurikans: +${wi.bonus}` : 'Super gemacht!'],
        last ? [['Enter', 'Weiter']] : [['Enter', 'Nächstes Level'], ['R', 'Nochmal'], ['L', 'Levelauswahl']],
        py => {
          for (let i = 0; i < 3; i++) {
            const k = Math.max(0, Math.min(1, (game.overlayT || 0) * 3 - 0.6 - i * 0.4));
            ctx.save(); ctx.shadowColor = 'rgba(180,120,0,0.6)'; ctx.shadowBlur = 8;
            drawStarShape(ctx, W / 2 - 70 + i * 70, py + 124 - (i === 1 ? 6 : 0), 24 * k, Math.sin(game.time * 2 + i) * 0.2, '#ffd23f', 5);
            ctx.restore();
          }
        });
    } else if (game.state === 'lose') {
      overlay(ctx, game, 'Oh nein!', '#ff8a8a', ['Keine Shurikans mehr übrig.', `Noch ${Physics.aliveEnemies(w)} böse Ninjas – versuch es nochmal!`],
        [['R', 'Nochmal'], ['L', 'Levelauswahl']]);
    }
  }

  function drawEnd(ctx, game) {
    const t = game.time;
    drawBackground(ctx, 'boss', t);
    panel(ctx, W / 2 - 130, 640, 260, 70, { fill: '#ffd23f', r: 14, stroke: '#b7791f', lw: 4 });
    text(ctx, '1', W / 2, 676, 44, '#b7791f');
    drawNinja(ctx, W / 2, 640, 2.4, { body: '#2f6fd6', dark: '#1d3f7a', band: '#ff4d4d', player: true, aim: 1.3 + Math.sin(t * 6) * 0.3, t, crown: true });
    for (let i = 0; i < 8; i++) {
      const a = t + i * Math.PI / 4;
      drawStarShape(ctx, W / 2 + Math.cos(a) * 260, 470 + Math.sin(a) * 120, 18, t * 2 + i, i % 2 ? '#ffe066' : '#ff9ec7', 5);
    }
    text(ctx, 'Du bist der', W / 2, 120, 54, '#ffffff', { stroke: '#2d2440', sw: 10 });
    text(ctx, 'NINJA-MEISTER!', W / 2, 210, 100, '#ffe066', { stroke: '#2d2440', sw: 18 });
    text(ctx, `Gesamtpunkte: ${game.totalScore}`, W / 2, 755, 36, '#ffffff', { stroke: '#2d2440', sw: 8 });
    ctx.save(); ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 5);
    text(ctx, 'Enter = zurück zum Start', W / 2, 820, 28, '#ffffff', { stroke: '#2d2440', sw: 6 });
    ctx.restore();
  }

  function draw(ctx, game) {
    if (game.state === 'title') return drawTitle(ctx, game);
    if (game.state === 'select') return drawSelect(ctx, game);
    if (game.state === 'end') return drawEnd(ctx, game);
    drawWorld(ctx, game);
    drawHUD(ctx, game);
    drawOverlay(ctx, game);
  }

  return { draw, fx, update, setView: v => { view = v; }, clear: () => { parts = []; shake = 0; flash = 0; } };
})();
