// MONSOON GARDEN — the garden itself: beds, crops, soil moisture and
// flooding, snails, the gardener, the guard duck, the rain barrel and the
// market stall. Owns the economy state (gold, tank, basket, upgrades) and
// emits events; game.js turns events into sound and HUD flashes.
'use strict';

const Garden = (() => {
  const COLS = 6, ROWS = 4;
  const BED_W = 118, BED_H = 78, GAP_X = 14, GAP_Y = 16;
  const GX = (1280 - (COLS * BED_W + (COLS - 1) * GAP_X)) / 2; // 251
  const GY = 168;

  let beds = [];
  let snails = [];
  let floaters = [];
  let streaks = [];
  let gardener = { x: 640, y: 620, tx: 640, ty: 620, face: 1, walk: 0, action: null, watering: 0 };
  let duck = { x: 300, y: 620, tx: 300, ty: 620, cool: 2, bob: 0 };
  let gold = START_GOLD;
  let tank = TANK_BASE;
  let basket = [];           // crop keys waiting to be sold
  let owned = { bigcan: false, boots: false, sprinkler: false, duck: false };
  let compost = 0;
  let weather = 'sun';
  let events = [];
  let rainTime = 0;

  const tankMax = () => (owned.bigcan ? 12 : TANK_BASE);
  const bedXY = (i) => ({ x: GX + (i % COLS) * (BED_W + GAP_X), y: GY + Math.floor(i / COLS) * (BED_H + GAP_Y) });
  const bedCenter = (i) => { const p = bedXY(i); return { x: p.x + BED_W / 2, y: p.y + BED_H / 2 }; };
  const frontOf = (i) => { const p = bedXY(i); return { x: p.x + BED_W / 2, y: p.y + BED_H + 16 }; };

  function reset() {
    beds = [];
    for (let i = 0; i < COLS * ROWS; i++) beds.push({ crop: null, progress: 0, water: 0.45, flood: 0 });
    snails = [];
    floaters = [];
    gold = START_GOLD;
    tank = TANK_BASE;
    basket = [];
    owned = { bigcan: false, boots: false, sprinkler: false, duck: false };
    compost = 0;
    gardener = { x: 640, y: 620, tx: 640, ty: 620, face: 1, walk: 0, action: null, watering: 0 };
    duck = { x: 300, y: 620, tx: 1100, ty: 620, cool: 2, bob: 0 };
  }

  function setWeather(w) { weather = w; }
  function dawn() {
    // A new day: snails retreat, the sprinkler (if owned) does its round.
    snails = [];
    if (owned.sprinkler) for (const b of beds) if (b.crop) b.water = Math.max(b.water, 0.85);
    if (weather === 'rain' || weather === 'storm') tank = tankMax(); // the barrel catches the sky
  }

  function sendTo(x, y, action) {
    gardener.tx = x;
    gardener.ty = y;
    gardener.action = action || null;
  }

  // ---- contextual bed work: drain > harvest > compost > water > plant ----
  function workBed(i, tool) {
    const b = beds[i];
    const f = frontOf(i);
    sendTo(f.x, f.y, () => {
      if (b.flood > 0.3) {
        b.flood = Math.max(0, b.flood - 0.55);
        b.water = 0.6;
        events.push({ t: 'drain', bed: i });
        floaters.push({ x: f.x, y: f.y - 90, text: 'drained', color: '#9fd8f7', t: 0 });
        return;
      }
      if (b.crop && stageOf(b.progress) === 3) {
        basket.push(b.crop);
        events.push({ t: 'harvest', bed: i, crop: b.crop });
        floaters.push({ x: f.x, y: f.y - 90, text: CROPS[b.crop].name + ' +1', color: '#ffd93b', t: 0 });
        b.crop = null; b.progress = 0; b.flood = 0;
        return;
      }
      if (tool === 'compost' && b.crop && compost > 0) {
        compost--;
        b.progress = Math.min(1, b.progress + 0.4);
        events.push({ t: 'compost', bed: i });
        floaters.push({ x: f.x, y: f.y - 90, text: '+40% growth', color: '#a5d6a7', t: 0 });
        return;
      }
      if (b.crop && b.water < 0.55) {
        if (tank > 0) {
          tank--;
          b.water = 1;
          gardener.watering = 0.45;
          events.push({ t: 'water', bed: i });
        } else events.push({ t: 'deny' });
        return;
      }
      if (!b.crop && tool && tool.startsWith('seed:')) {
        const key = tool.slice(5);
        if (gold >= CROPS[key].cost) {
          gold -= CROPS[key].cost;
          b.crop = key;
          b.progress = 0;
          events.push({ t: 'plant', bed: i, crop: key });
        } else events.push({ t: 'deny' });
        return;
      }
      if (b.crop && b.water >= 0.55) events.push({ t: 'deny' }); // already happy
    });
  }

  function click(x, y, tool) {
    // Snails first — a flick needs no walking.
    for (let i = snails.length - 1; i >= 0; i--) {
      const s = snails[i];
      const c = bedCenter(s.bed);
      if (Math.hypot(x - c.x, y - (c.y - 6)) < 30) {
        snails.splice(i, 1);
        events.push({ t: 'flick', x: c.x, y: c.y });
        floaters.push({ x: c.x, y: c.y - 40, text: 'flicked!', color: '#ffb3ba', t: 0 });
        return;
      }
    }
    if (x > 1086 && x < 1252 && y > 208 && y < 420) { // the market stall
      sendTo(1130, 452, () => {
        if (basket.length === 0) { events.push({ t: 'deny' }); return; }
        let sum = 0;
        for (const k of basket) sum += CROPS[k].sell;
        gold += sum;
        events.push({ t: 'sell', sum, n: basket.length });
        floaters.push({ x: 1130, y: 400, text: '+' + sum + 'g', color: '#ffd93b', t: 0 });
        basket = [];
      });
      return;
    }
    if (x > 36 && x < 150 && y > 250 && y < 420) { // the rain barrel
      sendTo(150, 400, () => {
        tank = tankMax();
        events.push({ t: 'refill' });
        floaters.push({ x: 110, y: 380, text: 'tank full', color: '#9fd8f7', t: 0 });
      });
      return;
    }
    for (let i = 0; i < beds.length; i++) {
      const p = bedXY(i);
      if (x >= p.x - 6 && x <= p.x + BED_W + 6 && y >= p.y - 6 && y <= p.y + BED_H + 22) { workBed(i, tool); return; }
    }
    sendTo(x, Math.max(140, Math.min(688, y)), null); // just a stroll
  }

  function buy(id) {
    const item = SHOP.find((s) => s.id === id);
    if (!item || gold < item.price) { events.push({ t: 'deny' }); return false; }
    if (id === 'fertilizer') { compost += 3; gold -= item.price; events.push({ t: 'buy', id }); return true; }
    if (owned[id]) { events.push({ t: 'deny' }); return false; }
    owned[id] = true;
    gold -= item.price;
    if (id === 'bigcan') tank = tankMax();
    events.push({ t: 'buy', id });
    return true;
  }

  function update(dt) {
    const W = WEATHER[weather];
    // Beds: moisture, growth, flood.
    for (const b of beds) {
      b.water = Math.min(1, Math.max(0, b.water + (W.rain * 2.4 - W.dry) * dt));
      if (b.water >= 0.99 && W.flood > 0) b.flood = Math.min(1, b.flood + W.flood * dt * 2.2);
      else if (b.water < 0.8) b.flood = Math.max(0, b.flood - dt * 0.05);
      if (!b.crop) continue;
      if (b.flood > 0.55) {
        b.progress -= dt * 0.022; // drowning
        if (b.progress <= 0) {
          b.crop = null; b.progress = 0;
          events.push({ t: 'drowned' });
        }
        continue;
      }
      if (b.water > 0.15) {
        const thirst = b.water > 0.5 ? 1 : 0.55;
        b.progress = Math.min(1, b.progress + (dt / CROPS[b.crop].grow) * growthRate(b.crop, weather) * thirst);
      }
    }
    // Snails arrive on wet feet.
    if (W.snails > 0 && snails.length < 4 && Math.random() < W.snails * dt) {
      const planted = beds.map((b, i) => (b.crop ? i : -1)).filter((i) => i >= 0);
      if (planted.length) snails.push({ bed: planted[(Math.random() * planted.length) | 0], phase: Math.random() * 6 });
    }
    for (const s of snails) {
      const b = beds[s.bed];
      if (!b.crop) { s.dead = true; continue; }
      b.progress = Math.max(0, b.progress - dt * 0.02);
    }
    snails = snails.filter((s) => !s.dead);
    // The duck earns its keep.
    if (owned.duck) {
      duck.cool -= dt;
      duck.bob += dt * 6;
      if (duck.cool <= 0 && snails.length) {
        const s = snails[0];
        const c = bedCenter(s.bed);
        duck.tx = c.x; duck.ty = c.y + 44;
        if (Math.hypot(duck.x - duck.tx, duck.y - duck.ty) < 14) {
          snails.shift();
          duck.cool = 3.5;
          events.push({ t: 'quack' });
          floaters.push({ x: c.x, y: c.y - 44, text: 'duck snack', color: '#ffffff', t: 0 });
        }
      } else if (Math.random() < dt * 0.2) {
        duck.tx = 120 + Math.random() * 1040;
        duck.ty = 580 + Math.random() * 90;
      }
      moveToward(duck, dt, 170);
    }
    // The gardener walks, then works.
    moveToward(gardener, dt, owned.boots ? 340 : 252);
    if (gardener.watering > 0) gardener.watering -= dt;
    if (gardener.action && Math.hypot(gardener.x - gardener.tx, gardener.y - gardener.ty) < 7) {
      const a = gardener.action;
      gardener.action = null;
      a();
    }
    // Rain streaks.
    rainTime += dt;
    if (W.rain > 0) {
      const n = weather === 'storm' ? 7 : 4;
      for (let i = 0; i < n; i++) streaks.push({ x: Math.random() * 1300, y: -20, v: 620 + Math.random() * 260 });
    }
    for (const s of streaks) { s.y += s.v * dt; s.x -= s.v * dt * 0.12; }
    streaks = streaks.filter((s) => s.y < 730);
    for (const f of floaters) { f.t += dt; f.y -= dt * 34; }
    floaters = floaters.filter((f) => f.t < 1.15);
  }

  function moveToward(e, dt, speed) {
    const dx = e.tx - e.x, dy = e.ty - e.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) { e.walk = 0; return; }
    e.face = dx >= 0 ? 1 : -1;
    e.walk = (e.walk || 0) + dt * 11;
    const step = Math.min(d, speed * dt);
    e.x += (dx / d) * step;
    e.y += (dy / d) * step;
  }

  // ---- drawing ----

  function drawBed(ctx, i) {
    const p = bedXY(i);
    const b = beds[i];
    // Soil: dry umber → wet near-black by moisture.
    const wet = b.water;
    ctx.fillStyle = `rgb(${Math.round(122 - wet * 52)},${Math.round(84 - wet * 36)},${Math.round(52 - wet * 20)})`;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, BED_W, BED_H, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,45,25,0.8)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; // furrows
    for (let r = 0; r < 3; r++) ctx.fillRect(p.x + 10, p.y + 16 + r * 22, BED_W - 20, 5);
    if (b.flood > 0.06) { // standing water
      ctx.fillStyle = `rgba(110,180,240,${0.25 + b.flood * 0.45})`;
      ctx.beginPath();
      ctx.roundRect(p.x + 3, p.y + 3, BED_W - 6, BED_H - 6, 10);
      ctx.fill();
    }
    if (b.crop) drawCrop(ctx, p, b);
    if (b.water < 0.18 && b.crop) { // thirsty marker
      ctx.fillStyle = '#7ec8f7';
      ctx.beginPath();
      ctx.moveTo(p.x + BED_W - 14, p.y + 8);
      ctx.quadraticCurveTo(p.x + BED_W - 6, p.y + 20, p.x + BED_W - 14, p.y + 24);
      ctx.quadraticCurveTo(p.x + BED_W - 22, p.y + 20, p.x + BED_W - 14, p.y + 8);
      ctx.fill();
    }
  }

  function drawCrop(ctx, p, b) {
    const crop = CROPS[b.crop];
    const stage = stageOf(b.progress);
    const cx = p.x + BED_W / 2, base = p.y + BED_H - 8;
    const wilt = b.flood > 0.55;
    ctx.save();
    if (wilt) ctx.globalAlpha = 0.55;
    if (stage === 0) {
      ctx.fillStyle = '#e8dcc0';
      for (const dx of [-26, 0, 26]) { ctx.beginPath(); ctx.ellipse(cx + dx, base - 12, 5, 3.4, 0, 0, Math.PI * 2); ctx.fill(); }
    } else {
      const h = stage === 1 ? 16 : stage === 2 ? 30 : 38;
      for (const dx of [-28, 0, 28]) {
        ctx.strokeStyle = crop.dark;
        ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(cx + dx, base); ctx.quadraticCurveTo(cx + dx + 3, base - h * 0.6, cx + dx, base - h); ctx.stroke();
        ctx.fillStyle = crop.color;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(cx + dx + s * 7, base - h * 0.72, 8.5, 4.6, s * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath(); ctx.ellipse(cx + dx, base - h - 2, 7.5, 4.2, 0, 0, Math.PI * 2); ctx.fill();
      }
      if (stage === 3) { // the produce itself
        ctx.fillStyle = crop.color;
        if (b.crop === 'kangkung') {
          ctx.fillStyle = '#69c24f';
          for (const dx of [-30, -10, 12, 30]) ctx.fillRect(cx + dx - 3, base - 58, 6, 34);
        } else if (b.crop === 'cabai') {
          ctx.fillStyle = '#e5484d';
          for (const [dx, dy] of [[-26, -26], [-4, -34], [20, -24], [30, -36], [-16, -16]]) {
            ctx.beginPath(); ctx.ellipse(cx + dx, base + dy, 4.6, 8.5, 0.5, 0, Math.PI * 2); ctx.fill();
          }
        } else if (b.crop === 'tomat') {
          for (const [dx, dy] of [[-24, -22], [2, -32], [26, -20]]) {
            ctx.beginPath(); ctx.arc(cx + dx, base + dy, 9.5, 0, Math.PI * 2); ctx.fill();
          }
        } else if (b.crop === 'melon') {
          ctx.fillStyle = '#a5d6a7';
          ctx.beginPath(); ctx.ellipse(cx, base - 12, 21, 14, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#6f9e72'; ctx.lineWidth = 2;
          for (const off of [-12, 0, 12]) { ctx.beginPath(); ctx.ellipse(cx + off, base - 12, 5.5, 13.4, 0, 0, Math.PI * 2); ctx.stroke(); }
        }
        // Ripe glow.
        ctx.strokeStyle = 'rgba(255,217,59,0.75)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.roundRect(p.x + 4, p.y + 4, BED_W - 8, BED_H - 8, 9); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawSnail(ctx, s) {
    const c = bedCenter(s.bed);
    const x = c.x + Math.sin(s.phase) * 20, y = c.y - 4;
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath(); ctx.ellipse(x + 6, y + 6, 17, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5a34'; // shell
    ctx.beginPath(); ctx.arc(x - 3, y, 12.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5f3c1f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x - 3, y, 7.5, 0.4, Math.PI * 1.7); ctx.stroke();
    ctx.beginPath(); ctx.arc(x - 3, y, 3.4, 0.4, Math.PI * 1.7); ctx.stroke();
    ctx.strokeStyle = '#c9a06a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x + 14, y - 2); ctx.lineTo(x + 19, y - 11); ctx.moveTo(x + 18, y - 1); ctx.lineTo(x + 24, y - 9); ctx.stroke();
    ctx.fillStyle = '#20242c';
    ctx.beginPath(); ctx.arc(x + 19, y - 12, 2, 0, Math.PI * 2); ctx.arc(x + 24, y - 10, 2, 0, Math.PI * 2); ctx.fill();
  }

  function drawGardener(ctx) {
    const g = gardener;
    const bob = g.walk ? Math.sin(g.walk) * 2.4 : Math.sin(rainTime * 2) * 0.8;
    ctx.save();
    ctx.translate(g.x, g.y + bob);
    ctx.scale(g.face, 1);
    ctx.fillStyle = '#3a3f47'; // boots
    ctx.fillRect(-13, -6, 10, 7); ctx.fillRect(4, -6, 10, 7);
    ctx.fillStyle = '#f7c948'; // the yellow raincoat
    ctx.beginPath();
    ctx.moveTo(-14, -4); ctx.quadraticCurveTo(-16, -38, -9, -46); ctx.lineTo(10, -46); ctx.quadraticCurveTo(16, -36, 14, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e0aa2e';
    ctx.fillRect(-2.4, -44, 4.8, 38);
    ctx.fillStyle = '#f2c894'; // head
    ctx.beginPath(); ctx.arc(1, -56, 11.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b2b30'; // hair + bun
    ctx.beginPath(); ctx.arc(1, -60, 11.5, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
    ctx.beginPath(); ctx.arc(-8, -66, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#20242c'; // eye
    ctx.beginPath(); ctx.arc(6, -55, 1.9, 0, Math.PI * 2); ctx.fill();
    // The watering can, always in hand.
    ctx.save();
    ctx.translate(19, -26);
    if (g.watering > 0) ctx.rotate(0.5);
    ctx.fillStyle = '#8fa3b8';
    ctx.beginPath(); ctx.roundRect(-4, -8, 21, 16, 3); ctx.fill();
    ctx.beginPath(); ctx.moveTo(15, -3); ctx.lineTo(27, -9); ctx.lineTo(28, -4); ctx.lineTo(16, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6d8299';
    ctx.fillRect(24, -11, 7, 4);
    ctx.strokeStyle = '#6d8299'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(6, -8, 7, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.restore();
    if (g.watering > 0) { // the stream
      ctx.strokeStyle = 'rgba(150,205,250,0.85)';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(44, -30);
        ctx.quadraticCurveTo(56, -18 + i * 2, 62 + i * 5, 2 + i * 3);
        ctx.stroke();
      }
    }
    ctx.restore();
    if (basket.length) { // the harvest basket rides on the back
      ctx.save();
      ctx.translate(g.x - g.face * 17, g.y - 34 + bob);
      ctx.fillStyle = '#a5713d';
      ctx.beginPath(); ctx.roundRect(-11, -8, 22, 15, 3); ctx.fill();
      ctx.fillStyle = '#e5484d';
      ctx.beginPath(); ctx.arc(-4, -9, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#58b368';
      ctx.beginPath(); ctx.arc(5, -10, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawDuck(ctx) {
    if (!owned.duck) return;
    const bob = Math.sin(duck.bob) * 1.6;
    ctx.save();
    ctx.translate(duck.x, duck.y + bob);
    ctx.scale(duck.tx >= duck.x ? 1 : -1, 1);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, -12, 19, 12.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(15, -22, 8.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9f2e';
    ctx.beginPath(); ctx.moveTo(21, -23); ctx.lineTo(31, -20); ctx.lineTo(21, -17); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#20242c';
    ctx.beginPath(); ctx.arc(17, -23.4, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ff9f2e'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-4, 5); ctx.moveTo(6, 0); ctx.lineTo(6, 5); ctx.stroke();
    ctx.restore();
  }

  function drawStations(ctx) {
    // Rain barrel (left): its level is the tank.
    ctx.fillStyle = '#3f6fb5';
    ctx.beginPath(); ctx.roundRect(58, 268, 66, 118, 9); ctx.fill();
    ctx.fillStyle = '#9fd8f7';
    const lvl = tank / tankMax();
    ctx.fillRect(64, 268 + 108 * (1 - lvl) + 4, 54, 108 * lvl - 6);
    ctx.fillStyle = '#2c4f80';
    ctx.fillRect(58, 292, 66, 7); ctx.fillRect(58, 344, 66, 7);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RAIN TANK', 91, 258);
    // Market stall (right).
    ctx.fillStyle = '#8a5a34';
    ctx.fillRect(1100, 300, 10, 104); ctx.fillRect(1216, 300, 10, 104);
    ctx.fillRect(1092, 372, 142, 14);
    for (let i = 0; i < 6; i++) { // striped awning
      ctx.fillStyle = i % 2 ? '#ef4756' : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(1086 + i * 25, 268); ctx.lineTo(1111 + i * 25, 268); ctx.lineTo(1117 + i * 25, 300); ctx.lineTo(1092 + i * 25, 300); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#6d4525';
    ctx.fillRect(1102, 336, 34, 30); ctx.fillRect(1148, 336, 34, 30); ctx.fillRect(1194, 336, 30, 30);
    ctx.fillStyle = '#e5484d';
    ctx.beginPath(); ctx.arc(1119, 334, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#58b368';
    ctx.beginPath(); ctx.arc(1165, 334, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd93b';
    ctx.beginPath(); ctx.arc(1209, 334, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('SELL HERE', 1163, 258);
  }

  function draw(ctx) {
    // Ground: wet-season greens with mud paths between the rows.
    ctx.fillStyle = weather === 'sun' ? '#79b657' : '#699e4e';
    ctx.fillRect(0, 108, 1280, 612);
    ctx.fillStyle = 'rgba(146,104,58,0.5)';
    for (let r = 0; r <= ROWS; r++) ctx.fillRect(GX - 26, GY + r * (BED_H + GAP_Y) - 13, COLS * (BED_W + GAP_X) + 38, 10);
    if (weather === 'rain' || weather === 'storm') { // puddle shine
      ctx.fillStyle = 'rgba(180,220,250,0.20)';
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.ellipse(140 + i * 150 + Math.sin(i * 7) * 30, 580 + (i % 3) * 42, 52, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawStations(ctx);
    for (let i = 0; i < beds.length; i++) drawBed(ctx, i);
    for (const s of snails) drawSnail(ctx, s);
    drawDuck(ctx);
    drawGardener(ctx);
    // Rain streaks over everything.
    if (streaks.length) {
      ctx.strokeStyle = weather === 'storm' ? 'rgba(200,225,255,0.75)' : 'rgba(200,225,255,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const s of streaks) { ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - 5, s.y + 17); }
      ctx.stroke();
    }
    // Floaters.
    ctx.textAlign = 'center';
    for (const f of floaters) {
      ctx.globalAlpha = 1 - f.t / 1.15;
      ctx.font = '800 19px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  return {
    reset, setWeather, dawn, click, buy, update, draw,
    takeEvents() { const e = events; events = []; return e; },
    bedCenter, frontOf,
    get gold() { return gold; },
    get tank() { return tank; },
    get tankMax() { return tankMax(); },
    get basket() { return basket; },
    get compost() { return compost; },
    get owned() { return owned; },
    get beds() { return beds; },
    set gold(v) { gold = v; },
    set basket(v) { basket = v; },
    plantBed(i, key, progress, water) { const b = beds[i]; b.crop = key; b.progress = progress; b.water = water; },
    addSnail(i) { snails.push({ bed: i, phase: 1 }); },
    gardenerTo(x, y) { gardener.x = x; gardener.y = y; gardener.tx = x; gardener.ty = y; },
  };
})();
