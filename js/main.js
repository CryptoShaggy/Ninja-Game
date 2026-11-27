'use strict';
// Spielablauf: Menüs, Level starten, Tasten auswerten, Spielschleife.
const Game = {
  state: 'title', level: 0, unlocked: 1, cursor: 0, world: null,
  type: 'normal', angle: 38, power: 62, hintT: 0, time: 0, throwT: 0,
  bubbles: [], toast: null, winInfo: null, overlayT: 0, resultT: 0, totalScore: 0, levelScores: {},
};

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const STEP = 1 / 60;
  let dpr = 1, scale = 1, offX = 0, offY = 0, acc = 0, last = performance.now();

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(320, window.innerWidth || 0), ch = Math.max(180, window.innerHeight || 0);
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
    scale = Math.min(cw / W, ch / H);
    offX = (cw - W * scale) / 2; offY = (ch - H * scale) / 2;
    Render.setView({ l: -offX / scale, r: (cw - offX) / scale, t: -offY / scale, b: (ch - offY) / scale });
  }
  window.addEventListener('resize', resize);
  resize();
  Input.init();

  const TAUNTS = ['Daneben!', 'Hihi!', 'Nicht getroffen!', 'Bäh!', 'Zu langsam!'];
  const BOSS_TAUNTS = ['Hahaha! Fang mich doch!', 'Du kriegst mich nie!', 'Ist das alles?'];
  const ouch = ['Aua!', 'Mein Helm!', 'Hey!'];

  function firstAvailable(w) { return TYPE_IDS.find(t => w.ammo[t] > 0) || 'normal'; }
  function toast(text) { Game.toast = { text, t: 1.6 }; }
  function say(id, text) { Game.bubbles = Game.bubbles.filter(b => b.id !== id); Game.bubbles.push({ id, text, t: 1.8 }); }

  function startLevel(i) {
    // Beim Neustart desselben Levels bleiben Winkel und Kraft erhalten – so kann man aus Fehlwürfen lernen.
    if (i !== Game.level || !Game.world) { Game.angle = 38; Game.power = 62; }
    Game.level = i;
    Game.world = Physics.createWorld(i);
    Game.state = 'play';
    Game.hintT = 8;
    Game.type = firstAvailable(Game.world);
    Game.bubbles = []; Game.resultT = 0; Game.overlayT = 0; acc = 0;
    Render.clear();
    Sound.setTheme(LEVELS[i].theme === 'boss' ? 'boss' : 'normal');
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.();
  }

  function handleEvents(ev) {
    const w = Game.world;
    for (const e of ev) {
      Render.fx(e);
      switch (e.t) {
        case 'throw': Sound.play('throw'); Game.throwT = 0.3; break;
        case 'break': Sound.play(e.mat === 'ice' ? 'ice' : e.mat === 'stone' ? 'stone' : 'wood'); break;
        case 'crack': Sound.play('hit'); break;
        case 'poof': Sound.play('poof'); break;
        case 'explode': Sound.play('explode'); break;
        case 'helmetOff': Sound.play('clonk'); if (Math.random() < 0.7) say(e.id, ouch[(Math.random() * ouch.length) | 0]); break;
        case 'clank': Sound.play('clank'); break;
        case 'stick': Sound.play('hit'); break;
        case 'land': if (e.v > 300) Sound.play('thud'); break;
        case 'thud': Sound.play('thud'); break;
        case 'bossHit': Sound.play('boss'); break;
        case 'bossDefeat': Sound.play('explode'); break;
        case 'bossJump': Sound.play('jump'); break;
        case 'bossLand': Sound.play('thud'); break;
        case 'summon': Sound.play('poof'); say(e.id, 'Ich helfe dir, Meister!'); break;
        case 'split': Sound.play('split'); break;
        case 'dash': Sound.play('dash'); break;
        case 'refill': Sound.play('refill'); break;
        case 'turnEnd':
          if (e.kills === 0) {
            if (w.boss && !w.boss.dead && Math.random() < 0.6) say('boss', BOSS_TAUNTS[(Math.random() * BOSS_TAUNTS.length) | 0]);
            else {
              const alive = w.enemies.filter(en => !en.dead);
              if (alive.length) { say(alive[(Math.random() * alive.length) | 0].id, TAUNTS[(Math.random() * TAUNTS.length) | 0]); Sound.play('taunt'); }
            }
          }
          if (w.ammo[Game.type] <= 0) Game.type = firstAvailable(w);
          break;
      }
    }
  }

  function finishLevel() {
    const w = Game.world;
    if (w.result === 'win') {
      const bonus = w.boss ? 0 : Physics.totalAmmo(w) * 1000;
      Game.winInfo = { score: w.score + bonus, bonus };
      Game.levelScores[Game.level] = Math.max(Game.levelScores[Game.level] || 0, w.score + bonus);
      Game.totalScore = Object.values(Game.levelScores).reduce((a, b) => a + b, 0);
      Game.unlocked = Math.min(LEVELS.length, Math.max(Game.unlocked, Game.level + 2));
      Game.state = 'win';
      Sound.play('win');
    } else {
      Game.state = 'lose';
      Sound.play('lose');
    }
    Game.overlayT = 0;
  }

  function playInput(keys, dt) {
    const w = Game.world;
    const fine = Input.shift();
    if (Input.isDown('ArrowUp')) Game.angle = Math.min(85, Game.angle + dt * (fine ? 8 : 40));
    if (Input.isDown('ArrowDown')) Game.angle = Math.max(-10, Game.angle - dt * (fine ? 8 : 40));
    if (Input.isDown('ArrowRight')) Game.power = Math.min(100, Game.power + dt * (fine ? 10 : 45));
    if (Input.isDown('ArrowLeft')) Game.power = Math.max(15, Game.power - dt * (fine ? 10 : 45));
    for (const k of keys) {
      const digit = k.match(/^(?:Digit|Numpad)([1-4])$/);
      if (digit) {
        const t = TYPE_IDS[+digit[1] - 1];
        if (w.ammo[t] > 0) { Game.type = t; Sound.play('select'); }
        else toast(`Keine ${SHURIKEN_TYPES[+digit[1] - 1].name}-Shurikans!`);
      } else if (k === 'Space') {
        const ev = [];
        if (w.phase === 'aim') {
          if (w.ammo[Game.type] <= 0) Game.type = firstAvailable(w);
          if (Physics.throwShuriken(w, Game.type, Game.angle, Game.power, ev)) Game.hintT = Math.min(Game.hintT, 1.5);
        } else Physics.special(w, ev);
        handleEvents(ev);
      } else if (k === 'KeyR') startLevel(Game.level);
      else if (k === 'KeyP' || k === 'Escape') { Game.state = 'pause'; Game.overlayT = 0; }
    }
  }

  function handleInput(dt) {
    const keys = Input.consume();
    for (const k of keys) {
      if (k === 'KeyM') toast(Sound.toggleMute() ? 'Ton aus' : 'Ton an');
      if (k === 'KeyF') toggleFullscreen();
    }
    const enter = keys.some(k => k === 'Enter' || k === 'NumpadEnter');
    switch (Game.state) {
      case 'title':
        if (enter || keys.includes('Space')) { Game.state = 'select'; Game.cursor = Math.min(Game.unlocked - 1, LEVELS.length - 1); Sound.play('select'); }
        break;
      case 'select': {
        const c = Game.cursor;
        for (const k of keys) {
          if (k === 'ArrowRight') Game.cursor = Math.min(LEVELS.length - 1, Game.cursor + 1);
          if (k === 'ArrowLeft') Game.cursor = Math.max(0, Game.cursor - 1);
          if (k === 'ArrowDown') Game.cursor = Math.min(LEVELS.length - 1, Game.cursor + 5);
          if (k === 'ArrowUp') Game.cursor = Math.max(0, Game.cursor - 5);
          if (k === 'Escape') Game.state = 'title';
        }
        if (c !== Game.cursor) Sound.play('move');
        if (enter || keys.includes('Space')) {
          if (Game.cursor < Game.unlocked) { Sound.play('select'); startLevel(Game.cursor); }
          else { Sound.play('taunt'); }
        }
        break;
      }
      case 'play': playInput(keys, dt); break;
      case 'pause':
        for (const k of keys) {
          if (k === 'KeyP' || k === 'Escape' || k === 'Enter') Game.state = 'play';
          if (k === 'KeyR') startLevel(Game.level);
          if (k === 'KeyL') { Game.state = 'select'; Game.cursor = Game.level; }
        }
        break;
      case 'win':
        if (Game.overlayT < 0.4) break;
        if (enter || keys.includes('Space')) {
          if (Game.level < LEVELS.length - 1) startLevel(Game.level + 1);
          else { Game.state = 'end'; Sound.setTheme('normal'); }
        } else if (keys.includes('KeyR')) startLevel(Game.level);
        else if (keys.includes('KeyL')) { Game.state = 'select'; Game.cursor = Math.min(Game.level + 1, LEVELS.length - 1); }
        break;
      case 'lose':
        if (Game.overlayT < 0.4) break;
        if (enter || keys.includes('KeyR') || keys.includes('Space')) startLevel(Game.level);
        else if (keys.includes('KeyL')) { Game.state = 'select'; Game.cursor = Game.level; }
        break;
      case 'end':
        if (enter) { Game.state = 'title'; }
        break;
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    tick(dt);
    requestAnimationFrame(frame);
  }

  function tick(dt) {
    Game.time += dt;
    Game.overlayT += dt;
    handleInput(dt);
    if (Game.state === 'play') {
      const w = Game.world;
      acc += dt;
      while (acc >= STEP) {
        const ev = [];
        Physics.step(w, STEP, ev);
        handleEvents(ev);
        acc -= STEP;
      }
      Game.hintT = Math.max(0, Game.hintT - dt);
      Game.throwT = Math.max(0, Game.throwT - dt);
      if (w.result) { Game.resultT += dt; if (Game.resultT > 0.9) finishLevel(); }
    }
    for (const b of Game.bubbles) b.t -= dt;
    Game.bubbles = Game.bubbles.filter(b => b.t > 0);
    if (Game.toast) Game.toast.t -= dt;
    if (Game.state !== 'pause') Render.update(dt);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#21124a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
    Render.draw(ctx, Game);
  }

  // Nur zum Testen: Spielzeit vorspulen, auch wenn das Fenster im Hintergrund ist.
  window.NinjaDebug = { startLevel, advance(sec) { for (let t = 0; t < sec; t += 1 / 60) tick(1 / 60); } };
  requestAnimationFrame(frame);
})();
