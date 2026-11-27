'use strict';
// Spiellogik ohne Grafik: Flugbahnen, Treffer, fallende Blöcke, Explosionen, Boss, Spielzüge.
// Alle Effekte werden als Ereignisse (ev) gemeldet; Grafik und Ton reagieren darauf.
const Physics = (() => {
  const overlapX = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;

  function circleRect(cx, cy, r, b) {
    const px = clamp(cx, b.x, b.x + b.w), py = clamp(cy, b.y, b.y + b.h);
    return dist2(cx, cy, px, py) < r * r;
  }
  function distRect(cx, cy, b) {
    const px = clamp(cx, b.x, b.x + b.w), py = clamp(cy, b.y, b.y + b.h);
    return Math.sqrt(dist2(cx, cy, px, py));
  }

  function createWorld(index) {
    const L = LEVELS[index];
    const w = {
      index, theme: L.theme, blocks: [], enemies: [], projectiles: [], boss: null,
      ammo: Object.assign({ normal: 0, fire: 0, triple: 0, blitz: 0 }, L.ammo),
      score: 0, phase: 'aim', settle: 0, pending: [], time: 0, kills: 0, turnKills: 0,
      nextId: 1, throws: 0, result: null,
    };
    for (const d of L.blocks) w.blocks.push(makeBlock(w, d.mat, d.x, GROUND - d.b - d.h, d.w, d.h));
    for (const d of L.enemies) w.enemies.push(makeEnemy(w, d.x, GROUND - d.b, d));
    if (L.boss) w.boss = makeBoss(w, L.boss);
    return w;
  }

  const totalAmmo = w => TYPE_IDS.reduce((s, t) => s + w.ammo[t], 0);
  const aliveEnemies = w => w.enemies.filter(e => !e.dead).length;
  const isWon = w => aliveEnemies(w) === 0 && (!w.boss || w.boss.dead);

  // ---------- Schaden ----------
  function damageBlock(w, b, dmg, ev, cause) {
    if (b.dead || b.fixed || dmg <= 0) return;
    b.hp -= dmg;
    if (b.hp > 0) { ev.push({ t: 'crack', x: b.x + b.w / 2, y: b.y + b.h / 2, mat: b.mat }); return; }
    b.dead = true;
    w.score += 50;
    ev.push({ t: 'break', mat: b.mat, x: b.x, y: b.y, w: b.w, h: b.h, cause });
    if (b.mat === 'barrel') w.pending.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: 135, t: 0.12 });
  }

  function defeatEnemy(w, e, ev, cause) {
    if (e.dead) return;
    e.dead = true;
    w.score += 500; w.kills++; w.turnKills++;
    ev.push({ t: 'poof', x: e.x, y: e.y - 30, cause, id: e.id });
  }

  function hitEnemy(w, e, dmg, ev) {
    if (e.dead) return;
    e.hp -= dmg; e.hurt = 0.35;
    if (e.hp <= 0) return defeatEnemy(w, e, ev, 'hit');
    if (e.helmet) { e.helmet = false; ev.push({ t: 'helmetOff', x: e.x, y: e.y - 62, id: e.id }); }
  }

  function hitBoss(w, dmg, ev) {
    const bo = w.boss;
    if (!bo || bo.dead) return;
    bo.hp -= dmg; bo.hurt = 0.45;
    w.score += 200;
    ev.push({ t: 'bossHit', x: bo.x, y: bo.y - 70, dmg });
    if (bo.hp <= 0) {
      bo.hp = 0; bo.dead = true; bo.jump = null;
      w.score += 5000;
      ev.push({ t: 'bossDefeat', x: bo.x, y: bo.y - 70 });
      for (const e of w.enemies) defeatEnemy(w, e, ev, 'boss');
    }
  }

  function explode(w, x, y, r, ev) {
    ev.push({ t: 'explode', x, y, r });
    for (const b of w.blocks) {
      if (b.dead || b.fixed) continue;
      if (distRect(x, y, b) < r) damageBlock(w, b, b.mat === 'stone' ? 2 : 3, ev, 'explode');
    }
    for (const e of w.enemies) {
      if (!e.dead && Math.sqrt(dist2(x, y, e.x, e.y - 30)) < r + e.r) hitEnemy(w, e, 2, ev);
    }
    const bo = w.boss;
    if (bo && !bo.dead && Math.sqrt(dist2(x, y, bo.x, bo.y - 65)) < r + bo.r) hitBoss(w, 2, ev);
  }

  // ---------- Shurikans ----------
  function kill(p, fade) { p.dead = true; p.fade = fade; }

  function explodeProj(w, p, ev) {
    kill(p, 0);
    explode(w, p.x, p.y, 140, ev);
  }

  function bounceOff(p, b, ev) {
    let cx = clamp(p.x, b.x, b.x + b.w), cy = clamp(p.y, b.y, b.y + b.h);
    let nx = p.x - cx, ny = p.y - cy, d = Math.hypot(nx, ny);
    if (d < 0.001) { // Mittelpunkt steckt im Block: kürzesten Weg nach außen nehmen
      const dl = p.x - b.x, dr = b.x + b.w - p.x, dt = p.y - b.y, db = b.y + b.h - p.y;
      const m = Math.min(dl, dr, dt, db);
      if (m === dl) { nx = -1; ny = 0; cx = b.x; } else if (m === dr) { nx = 1; ny = 0; cx = b.x + b.w; }
      else if (m === dt) { nx = 0; ny = -1; cy = b.y; } else { nx = 0; ny = 1; cy = b.y + b.h; }
      d = 1;
    }
    nx /= d; ny /= d;
    const dot = p.vx * nx + p.vy * ny;
    if (dot < 0) { p.vx -= 2 * dot * nx; p.vy -= 2 * dot * ny; }
    p.vx *= 0.42; p.vy *= 0.42;
    p.x = cx + nx * (p.r * 0.85 + 1); p.y = cy + ny * (p.r * 0.85 + 1);
    p.bounces++;
    ev.push({ t: 'clank', x: cx, y: cy, mat: b.mat });
    if (Math.hypot(p.vx, p.vy) < 140 || p.bounces > 3) kill(p, 1.0);
  }

  function collide(w, p, ev) {
    if (p.x < -200 || p.x > W + 300 || p.y > H + 100 || p.y < -2500) { kill(p, 0); return; }
    if (p.y + p.r >= GROUND) {
      p.y = GROUND - p.r * 0.5;
      if (p.type === 'fire') return explodeProj(w, p, ev);
      ev.push({ t: 'stick', x: p.x, y: GROUND });
      kill(p, 1.2); return;
    }
    for (const e of w.enemies) {
      if (e.dead || p.hits.includes(e.id)) continue;
      if (dist2(p.x, p.y, e.x, e.y - 30) < (e.r + p.r) ** 2) {
        if (p.type === 'fire') return explodeProj(w, p, ev);
        p.hits.push(e.id);
        hitEnemy(w, e, p.dash ? 2 : 1, ev);
        if (!p.dash) { p.vx *= 0.6; p.vy *= 0.6; }
      }
    }
    const bo = w.boss;
    if (bo && !bo.dead && !p.hits.includes(bo.id) && dist2(p.x, p.y, bo.x, bo.y - 65) < (bo.r + p.r) ** 2) {
      if (p.type === 'fire') return explodeProj(w, p, ev);
      p.hits.push(bo.id);
      hitBoss(w, p.dash ? 2 : 1, ev);
      if (!p.dash) { p.vx = -p.vx * 0.3; p.vy = -Math.abs(p.vy) * 0.3 - 120; }
    }
    for (const b of w.blocks) {
      if (b.dead || p.hits.includes(b.id)) continue;
      if (!circleRect(p.x, p.y, p.r * 0.85, b)) continue;
      if (p.type === 'fire') return explodeProj(w, p, ev);
      const speed = Math.hypot(p.vx, p.vy);
      if (p.dash) {
        if (b.fixed) { ev.push({ t: 'stick', x: p.x, y: p.y }); kill(p, 1.0); return; }
        p.hits.push(b.id);
        damageBlock(w, b, 2, ev, 'hit');
        continue;
      }
      if (b.fixed || b.mat === 'stone' || speed < 260) { bounceOff(p, b, ev); if (p.dead) return; continue; }
      p.hits.push(b.id);
      damageBlock(w, b, 1, ev, 'hit');
      if (b.dead) { const k = MATERIALS[b.mat].pass; p.vx *= k; p.vy *= k; }
      else { ev.push({ t: 'stick', x: p.x, y: p.y }); kill(p, 1.0); return; }
    }
  }

  function stepProjectiles(w, dt, ev) {
    const list = w.projectiles.slice();
    for (const p of list) {
      if (p.dead) { p.fade -= dt; continue; }
      p.age += dt;
      if (p.dash) { p.dashT -= dt; if (p.dashT <= 0) p.dash = false; }
      const speed = Math.hypot(p.vx, p.vy);
      const n = Math.max(1, Math.ceil(speed * dt / 5));
      const sdt = dt / n;
      for (let i = 0; i < n && !p.dead; i++) {
        if (!p.dash) p.vy += GRAV * sdt;
        p.x += p.vx * sdt; p.y += p.vy * sdt;
        collide(w, p, ev);
      }
      p.rot += dt * (p.dash ? 40 : 16);
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 14) p.trail.shift();
    }
    w.projectiles = w.projectiles.filter(p => !(p.dead && p.fade <= 0));
  }

  // ---------- Blöcke ----------
  function supportOf(w, b) {
    const bottom = b.y + b.h;
    if (bottom >= GROUND - 0.5) return 'ok';
    let L = Infinity, R = -Infinity, any = false;
    for (const s of w.blocks) {
      if (s === b || s.dead) continue;
      if (Math.abs(s.y - bottom) < 1.5 && overlapX(b, s) > 2) {
        any = true;
        L = Math.min(L, Math.max(b.x, s.x));
        R = Math.max(R, Math.min(b.x + b.w, s.x + s.w));
      }
    }
    if (!any) return 'none';
    const cx = b.x + b.w / 2;
    return (L <= cx + 1 && R >= cx - 1) ? 'ok' : 'tip';
  }

  function stepBlocks(w, dt, ev) {
    const arr = w.blocks.filter(b => !b.dead && !b.fixed).sort((a, b) => (b.y + b.h) - (a.y + a.h));
    for (const b of arr) {
      if (b.dead) continue;
      if (!b.falling) {
        const s = supportOf(w, b);
        if (s === 'ok') { b.tip = 0; continue; }
        if (s === 'tip') {
          b.tip += dt;
          if (b.tip > 0.15) damageBlock(w, b, 99, ev, 'collapse');
          continue;
        }
        b.falling = true; b.vy = 0;
      }
      const bottom = b.y + b.h;
      b.vy += GRAV * dt;
      const nb = bottom + b.vy * dt;
      let land = GROUND;
      for (const s of w.blocks) {
        if (s === b || s.dead) continue;
        if (overlapX(b, s) > 2 && s.y >= bottom - 1 && s.y <= nb && s.y < land) land = s.y;
      }
      const fast = b.vy > 120;
      if (nb >= land) {
        const impact = b.vy;
        b.y = land - b.h; b.vy = 0; b.falling = false;
        ev.push({ t: 'land', x: b.x + b.w / 2, y: land, mat: b.mat, v: impact, w: b.w });
        if (impact > 560 && b.mat !== 'stone') damageBlock(w, b, 1, ev, 'collapse');
      } else b.y = nb - b.h;
      if (fast) {
        for (const e of w.enemies) {
          if (!e.dead && circleRect(e.x, e.y - 30, e.r * 0.8, b)) defeatEnemy(w, e, ev, 'crush');
        }
      }
    }
  }

  // ---------- Gegner ----------
  function enemySupported(w, e) {
    if (e.y >= GROUND - 0.5) return true;
    for (const s of w.blocks) {
      if (!s.dead && Math.abs(s.y - e.y) < 1.5 && e.x >= s.x - 4 && e.x <= s.x + s.w + 4) return true;
    }
    return false;
  }

  function stepEnemies(w, dt, ev) {
    for (const e of w.enemies) {
      if (e.dead) continue;
      e.hurt = Math.max(0, e.hurt - dt);
      if (e.move && !e.falling) {
        e.x += e.move[2] * e.dir * dt;
        if (e.x > e.move[1]) { e.x = e.move[1]; e.dir = -1; }
        if (e.x < e.move[0]) { e.x = e.move[0]; e.dir = 1; }
      }
      if (!e.falling && !enemySupported(w, e)) { e.falling = true; e.vy = 0; e.fallFrom = e.y; }
      if (e.falling) {
        e.vy += GRAV * dt;
        const ny = e.y + e.vy * dt;
        let land = GROUND;
        for (const s of w.blocks) {
          if (!s.dead && e.x >= s.x - 4 && e.x <= s.x + s.w + 4 && s.y >= e.y - 1 && s.y <= ny && s.y < land) land = s.y;
        }
        if (ny >= land) {
          e.y = land; e.falling = false; e.vy = 0;
          if (e.y - e.fallFrom > 85) defeatEnemy(w, e, ev, 'fall');
          else ev.push({ t: 'thud', x: e.x, y: e.y });
        } else e.y = ny;
      }
    }
  }

  // ---------- Boss ----------
  function stepBoss(w, dt, ev) {
    const bo = w.boss;
    if (!bo || bo.dead) return;
    bo.hurt = Math.max(0, bo.hurt - dt);
    if (bo.jump) {
      const j = bo.jump;
      j.t += dt;
      const k = Math.min(1, j.t / j.dur);
      const from = bo.spots[j.from], to = bo.spots[j.to];
      bo.x = from.x + (to.x - from.x) * k;
      bo.y = from.y + (to.y - from.y) * k - Math.sin(Math.PI * k) * 230;
      if (k >= 1) {
        bo.jump = null; bo.spot = j.to; bo.x = to.x; bo.y = to.y; bo.jumps++;
        ev.push({ t: 'bossLand', x: bo.x, y: bo.y });
        if (bo.jumps % 2 === 0) summon(w, ev);
      }
      return;
    }
    if (w.phase !== 'aim') return;
    bo.timer -= dt;
    bo.warn = bo.timer < 0.7 ? 1 : 0;
    if (bo.timer <= 0) {
      const options = bo.spots.map((_, i) => i).filter(i => i !== bo.spot && spotFree(w, bo.spots[i]));
      bo.timer = 6; bo.warn = 0;
      if (!options.length) return;
      const to = options[Math.floor(Math.random() * options.length)];
      bo.jump = { from: bo.spot, to, t: 0, dur: 0.9 };
      ev.push({ t: 'bossJump', x: bo.x, y: bo.y });
    }
  }

  function spotFree(w, s) {
    return !w.enemies.some(e => !e.dead && Math.abs(e.x - s.x) < 90 && Math.abs(e.y - s.y) < 40);
  }

  function summon(w, ev) {
    const bo = w.boss;
    if (aliveEnemies(w) >= 2) return;
    const free = bo.spots.filter((s, i) => i !== bo.spot && spotFree(w, s));
    if (!free.length) return;
    const s = free[Math.floor(Math.random() * free.length)];
    const e = makeEnemy(w, s.x, s.y, { helmet: Math.random() < 0.4 });
    w.enemies.push(e);
    ev.push({ t: 'summon', x: e.x, y: e.y - 30, id: e.id });
  }

  // ---------- Spielzug ----------
  function launchSpeed(power) { return 450 + power * 8.5; }

  function throwShuriken(w, type, angleDeg, power, ev) {
    if (w.phase !== 'aim' || w.result || w.ammo[type] <= 0) return false;
    w.ammo[type]--;
    const a = angleDeg * Math.PI / 180, sp = launchSpeed(power);
    w.projectiles.push(makeShuriken(w, type, LAUNCH.x, LAUNCH.y, Math.cos(a) * sp, -Math.sin(a) * sp));
    w.phase = 'flying'; w.settle = 0; w.turnKills = 0; w.throws++;
    ev.push({ t: 'throw', type });
    return true;
  }

  function special(w, ev) {
    for (let i = w.projectiles.length - 1; i >= 0; i--) {
      const p = w.projectiles[i];
      if (p.dead || p.used || p.type === 'normal') continue;
      p.used = true;
      if (p.type === 'fire') { ev.push({ t: 'fireSpecial' }); explodeProj(w, p, ev); return true; }
      if (p.type === 'triple') {
        for (const da of [-0.2, 0.2]) {
          const c = Math.cos(da), s = Math.sin(da);
          const q = makeShuriken(w, 'triple', p.x, p.y, p.vx * c - p.vy * s, p.vx * s + p.vy * c);
          q.used = true; q.hits = p.hits.slice();
          w.projectiles.push(q);
        }
        ev.push({ t: 'split', x: p.x, y: p.y });
        return true;
      }
      if (p.type === 'blitz') {
        const sp = Math.hypot(p.vx, p.vy) || 1;
        p.vx = p.vx / sp * 1800; p.vy = p.vy / sp * 1800;
        p.dash = true; p.dashT = 1.0;
        ev.push({ t: 'dash', x: p.x, y: p.y });
        return true;
      }
    }
    return false;
  }

  function endTurn(w, ev) {
    w.phase = 'aim'; w.settle = 0;
    if (isWon(w)) { w.result = 'win'; return; }
    if (w.boss && totalAmmo(w) < 2) {
      w.ammo.normal += 3; w.ammo.fire += 1; w.ammo.triple += 1;
      ev.push({ t: 'refill' });
    }
    if (totalAmmo(w) === 0) { w.result = 'lose'; return; }
    ev.push({ t: 'turnEnd', kills: w.turnKills });
    w.turnKills = 0;
  }

  function busy(w) {
    return w.projectiles.some(p => !p.dead) || w.pending.length > 0 ||
      w.blocks.some(b => !b.dead && (b.falling || b.tip > 0)) ||
      w.enemies.some(e => !e.dead && e.falling) || (w.boss && w.boss.jump);
  }

  function step(w, dt, ev) {
    if (w.result) return;
    w.time += dt;
    stepProjectiles(w, dt, ev);
    for (const pe of w.pending.slice()) {
      pe.t -= dt;
      if (pe.t <= 0) { w.pending.splice(w.pending.indexOf(pe), 1); explode(w, pe.x, pe.y, pe.r, ev); }
    }
    stepBlocks(w, dt, ev);
    stepEnemies(w, dt, ev);
    stepBoss(w, dt, ev);
    if (w.phase === 'flying') {
      if (busy(w)) w.settle = 0;
      else { w.settle += dt; if (w.settle > 0.6) endTurn(w, ev); }
    } else if (w.phase === 'aim' && isWon(w) && !busy(w)) {
      w.result = 'win';
    }
  }

  // Vorschau der Flugbahn (nur der Anfang)
  function preview(angleDeg, power, seconds) {
    const a = angleDeg * Math.PI / 180, sp = launchSpeed(power);
    let x = LAUNCH.x, y = LAUNCH.y, vx = Math.cos(a) * sp, vy = -Math.sin(a) * sp;
    const pts = [], dt = 1 / 60;
    for (let t = 0; t < seconds; t += dt) {
      vy += GRAV * dt; x += vx * dt; y += vy * dt;
      if (y > GROUND) break;
      pts.push({ x, y });
    }
    return pts;
  }

  return { createWorld, step, throwShuriken, special, preview, totalAmmo, aliveEnemies, isWon, supportOf };
})();
