// MONSOON GARDEN — orchestration: the season's shape (menu → 7 days with a
// shop at every dusk → the reckoning), the HUD with its forecast calendar,
// and the ?shot= tableaux. All simulation lives in garden.js; all numbers
// live in rules.js; this file conducts.
'use strict';

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = 1280, H = 720;
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');

  let state = 'menu';        // 'menu' | 'dawn' | 'play' | 'shop' | 'end'
  let day = 0;               // 0..6
  let dayT = 0;              // seconds left in the day
  let dawnT = 0;
  let tool = 'seed:kangkung';
  let time = 0;
  let flash = 0;             // lightning overlay
  let finalGold = 0;

  const weatherToday = () => WEATHER_CALENDAR[day];

  function text(str, x, y, size, color, align, weight) {
    ctx.font = `${weight || 700} ${size}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
  function panel(x, y, w, h, r, color) {
    ctx.fillStyle = color || 'rgba(18,26,20,0.78)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function startSeason() {
    Garden.reset();
    day = 0;
    beginDay();
    AudioSys.startMusic();
  }

  function beginDay() {
    Input.takeClicks();   // drop clicks queued by menus and markets
    Input.consumePress();
    Garden.setWeather(weatherToday());
    Garden.dawn();
    dayT = DAY_SECONDS;
    state = 'dawn';
    dawnT = 1.6;
    AudioSys.dawn();
    AudioSys.setRain(weatherToday() === 'rain' ? 0.5 : weatherToday() === 'storm' ? 1 : 0);
    if (weatherToday() === 'storm') { AudioSys.thunder(); flash = 0.5; }
  }

  function endDay() {
    AudioSys.dusk();
    AudioSys.setRain(0);
    if (day >= 6) {
      finalGold = Garden.gold + Garden.basket.reduce((s, k) => s + CROPS[k].sell, 0);
      state = 'end';
      AudioSys.stopMusic();
    } else {
      state = 'shop';
    }
  }

  function handleEvents() {
    for (const e of Garden.takeEvents()) {
      if (e.t === 'plant') AudioSys.plant();
      else if (e.t === 'water') AudioSys.water();
      else if (e.t === 'harvest') AudioSys.harvest();
      else if (e.t === 'sell') AudioSys.coin();
      else if (e.t === 'flick') AudioSys.flick();
      else if (e.t === 'quack') AudioSys.quack();
      else if (e.t === 'buy') AudioSys.buy();
      else if (e.t === 'deny') AudioSys.deny();
      else if (e.t === 'refill') AudioSys.water();
      else if (e.t === 'drowned') AudioSys.deny();
    }
  }

  function update(dt) {
    time += dt;
    if (Input.keyHit('m')) AudioSys.toggleMute();
    if (flash > 0) flash -= dt;

    if (state === 'menu') {
      Garden.update(dt * 0.25); // a slow living backdrop
      if (Input.consumePress()) { AudioSys.click(); startSeason(); }
      return;
    }
    if (state === 'dawn') {
      Garden.update(dt);
      dawnT -= dt;
      if (dawnT <= 0) state = 'play';
      return;
    }
    if (state === 'play') {
      // Tool keys.
      CROP_KEYS.forEach((k, i) => { if (Input.keyHit(String(i + 1))) tool = 'seed:' + k; });
      if (Input.keyHit('f')) tool = 'compost';
      for (const c of Input.takeClicks()) routeClick(c.x, c.y);
      Garden.update(dt);
      handleEvents();
      if (weatherToday() === 'storm' && Math.random() < dt * 0.14) { flash = 0.4; AudioSys.thunder(); }
      dayT -= dt;
      if (dayT <= 0) endDay();
      return;
    }
    if (state === 'shop') {
      Garden.update(dt * 0.2);
      for (const c of Input.takeClicks()) shopClick(c.x, c.y);
      if (Input.keyHit(' ') || Input.keyHit('Enter')) sleep();
      return;
    }
    if (state === 'end') {
      Garden.update(dt * 0.2);
      if (Input.consumePress()) { AudioSys.click(); state = 'menu'; Garden.reset(); Garden.setWeather('sun'); }
    }
  }

  // Clicks during play: the palette and HUD first, the garden after.
  function routeClick(x, y) {
    if (y > 566 && y < 700) {
      CROP_KEYS.forEach((k, i) => {
        const bx = 196 + i * 178;
        if (x > bx && x < bx + 164) { tool = 'seed:' + k; AudioSys.click(); }
      });
      if (x > 940 && x < 1104) { tool = 'compost'; AudioSys.click(); }
      return;
    }
    Garden.click(x, y, tool);
  }

  const shopLayout = () => SHOP.map((item, i) => ({ item, x: 190 + (i % 3) * 310, y: 218 + Math.floor(i / 3) * 168, w: 286, h: 148 }));
  function shopClick(x, y) {
    for (const s of shopLayout()) {
      if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) { Garden.buy(s.item.id); handleEvents(); return; }
    }
    if (x > 490 && x < 790 && y > 580 && y < 652) sleep();
  }
  function sleep() {
    AudioSys.click();
    day++;
    beginDay();
  }

  // ---- drawing ----

  function drawSkyBand() {
    const w = WEATHER[weatherToday()];
    const sky = state === 'shop' || state === 'end' ? ['#2c3550', '#46536e'] : weatherToday() === 'sun' ? ['#8fd0f5', '#cfeeff'] : weatherToday() === 'cloud' ? ['#9db3c4', '#cfdde8'] : ['#5f748c', '#93a9bd'];
    const g = ctx.createLinearGradient(0, 0, 0, 112);
    g.addColorStop(0, sky[0]);
    g.addColorStop(1, sky[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 112);
    if (day >= 6 && weatherToday() === 'sun' && state !== 'menu') { // the season-ending rainbow
      ctx.save();
      ctx.globalAlpha = 0.5;
      const cols = ['#ef4756', '#ff9f2e', '#ffd93b', '#58b368', '#4a90d9'];
      cols.forEach((c, i) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(1010, 118, 120 - i * 8, Math.PI, Math.PI * 2); ctx.stroke();
      });
      ctx.restore();
    }
    text(`${w.icon} ${w.label}`, 1170, 22, 19, '#ffffff', 'center', 800);
  }

  function drawHUD() {
    // Calendar strip: the whole forecast, today lit.
    for (let i = 0; i < 7; i++) {
      const x = 22 + i * 62;
      const isToday = i === day && state !== 'menu';
      panel(x, 12, 54, 56, 10, isToday ? 'rgba(255,217,59,0.92)' : 'rgba(18,26,20,0.55)');
      text(WEATHER[WEATHER_CALENDAR[i]].icon, x + 27, 34, 21, '#fff');
      text('D' + (i + 1), x + 27, 57, 13, isToday ? '#20242c' : '#cfe3d8', 'center', 800);
    }
    text(`DAY ${day + 1} / 7`, 478, 26, 20, '#ffffff', 'left', 800);
    text(`${Garden.gold}g`, 478, 58, 26, '#ffd93b', 'left', 800);
    text(`goal ${GOAL_GOLD}g`, 478, 84, 14, '#cfe3d8', 'left');
    // Goal progress.
    ctx.fillStyle = 'rgba(18,26,20,0.55)';
    ctx.beginPath(); ctx.roundRect(640, 66, 300, 13, 6); ctx.fill();
    ctx.fillStyle = '#ffd93b';
    const p = Math.min(1, Garden.gold / GOAL_GOLD);
    if (p > 0) { ctx.beginPath(); ctx.roundRect(640, 66, 300 * p, 13, 6); ctx.fill(); }
    // Day timer.
    ctx.fillStyle = 'rgba(18,26,20,0.55)';
    ctx.beginPath(); ctx.roundRect(640, 24, 300, 15, 7); ctx.fill();
    ctx.fillStyle = dayT < 10 ? '#ef4756' : '#7ec8f7';
    if (dayT > 0) { ctx.beginPath(); ctx.roundRect(640, 24, 300 * (dayT / DAY_SECONDS), 15, 7); ctx.fill(); }
    text(Math.ceil(dayT) + 's', 958, 32, 17, '#ffffff', 'left', 800);
    // Tank + basket.
    text(`💧 ${Garden.tank}/${Garden.tankMax}`, 1010, 58, 21, '#ffffff', 'left', 800);
    const basketValue = Garden.basket.reduce((s, k) => s + CROPS[k].sell, 0);
    text(`🧺 ${Garden.basket.length} (${basketValue}g)`, 1010, 86, 18, '#ffd93b', 'left', 800);
    if (AudioSys.isMuted()) text('MUTED', 1222, 100, 13, 'rgba(255,255,255,0.8)');
  }

  function drawPalette() {
    panel(160, 560, 960, 146, 18);
    CROP_KEYS.forEach((k, i) => {
      const c = CROPS[k];
      const bx = 196 + i * 178;
      const selected = tool === 'seed:' + k;
      ctx.fillStyle = selected ? 'rgba(255,217,59,0.28)' : 'rgba(255,255,255,0.07)';
      ctx.beginPath(); ctx.roundRect(bx, 578, 164, 110, 12); ctx.fill();
      if (selected) { ctx.strokeStyle = '#ffd93b'; ctx.lineWidth = 2.6; ctx.stroke(); }
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(bx + 82, 606, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.dark;
      ctx.beginPath(); ctx.arc(bx + 74, 600, 6, 0, Math.PI * 2); ctx.fill();
      text(c.name, bx + 82, 634, 19, '#ffffff', 'center', 800);
      text(`${c.cost}g → ${c.sell}g · ${c.grow}s`, bx + 82, 658, 14.5, '#cfe3d8');
      text('[' + (i + 1) + ']', bx + 82, 574 + 100, 12, '#8fa89a');
      if (c.loves !== 'any') text(c.loves === 'sun' ? '☀ ×2' : '🌧 ×2', bx + 138, 590, 14, '#ffd93b', 'center', 800);
    });
    const bx = 940;
    const selected = tool === 'compost';
    ctx.fillStyle = selected ? 'rgba(255,217,59,0.28)' : 'rgba(255,255,255,0.07)';
    ctx.beginPath(); ctx.roundRect(bx, 578, 164, 110, 12); ctx.fill();
    if (selected) { ctx.strokeStyle = '#ffd93b'; ctx.lineWidth = 2.6; ctx.stroke(); }
    text('🪱', bx + 82, 608, 24, '#fff');
    text('Compost', bx + 82, 634, 19, '#ffffff', 'center', 800);
    text(`×${Garden.compost} · +40% [F]`, bx + 82, 658, 14.5, '#cfe3d8');
  }

  function drawMenu() {
    drawSkyBand();
    Garden.draw(ctx);
    panel(W / 2 - 360, 128, 720, 216, 26);
    text('MONSOON GARDEN', W / 2, 190, 62, '#ffd93b', 'center', 800);
    text('seven days of rain, sun and snails', W / 2, 240, 25, '#ffffff');
    text('The forecast is on the calendar — plant against the sky,', W / 2, 282, 19.5, '#cfe3d8');
    text('water from the rain tank, and sell before the season ends.', W / 2, 308, 19.5, '#cfe3d8');
    panel(W / 2 - 260, 384, 520, 96, 20);
    text(`GOAL — earn ${GOAL_GOLD}g in 7 days`, W / 2, 418, 23, '#ffffff', 'center', 800);
    text('CLICK or press any key to start', W / 2, 452, 18, '#ffd93b');
  }

  function drawDawn() {
    const w = WEATHER[weatherToday()];
    panel(W / 2 - 250, 268, 500, 150, 24);
    text(`DAY ${day + 1}`, W / 2, 318, 44, '#ffd93b', 'center', 800);
    text(`${w.icon}  ${w.label}`, W / 2, 372, 30, '#ffffff');
  }

  function drawShop() {
    ctx.fillStyle = 'rgba(10,14,24,0.66)';
    ctx.fillRect(0, 0, W, H);
    text('DUSK MARKET', W / 2, 118, 44, '#ffd93b', 'center', 800);
    text(`Day ${day + 1} done · ${Garden.gold}g in hand · the stall buys at dawn prices all night`, W / 2, 162, 20, '#cfe3d8');
    for (const s of shopLayout()) {
      const isOwned = s.item.id !== 'fertilizer' && Garden.owned[s.item.id];
      panel(s.x, s.y, s.w, s.h, 16, isOwned ? 'rgba(60,80,60,0.85)' : 'rgba(24,32,44,0.9)');
      text(s.item.name, s.x + s.w / 2, s.y + 34, 22, '#ffffff', 'center', 800);
      text(s.item.desc, s.x + s.w / 2, s.y + 68, 15.5, '#cfe3d8');
      text(isOwned ? 'OWNED' : s.item.price + 'g', s.x + s.w / 2, s.y + 112, 22, isOwned ? '#a5d6a7' : Garden.gold >= s.item.price ? '#ffd93b' : '#8a97a5', 'center', 800);
    }
    panel(490, 580, 300, 72, 16, 'rgba(255,217,59,0.92)');
    text(`SLEEP → DAY ${day + 2}`, 640, 616, 24, '#20242c', 'center', 800);
  }

  function drawEnd() {
    ctx.fillStyle = 'rgba(10,14,24,0.6)';
    ctx.fillRect(0, 0, W, H);
    panel(W / 2 - 330, 150, 660, 400, 26);
    text('THE SEASON ENDS', W / 2, 216, 44, '#ffffff', 'center', 800);
    text(`${finalGold}g`, W / 2, 300, 72, '#ffd93b', 'center', 800);
    text(finalGold >= GOAL_GOLD ? '🌈 The garden beat the monsoon!' : 'The monsoon keeps the difference.', W / 2, 362, 23, '#ffffff');
    text(rankFor(finalGold), W / 2, 404, 20, '#cfe3d8');
    text('(basket sold at dawn prices)', W / 2, 448, 15, '#8fa89a');
    text('click or press a key for the menu', W / 2, 506, 18, '#ffd93b');
  }

  function draw() {
    if (state === 'menu') return drawMenu();
    drawSkyBand();
    Garden.draw(ctx);
    drawHUD();
    drawPalette();
    if (state === 'dawn') drawDawn();
    if (state === 'shop') drawShop();
    if (state === 'end') drawEnd();
    if (flash > 0) {
      ctx.fillStyle = `rgba(240,246,255,${flash * 0.55})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // ---- screenshot tableaux ----
  function tableau(kind) {
    Garden.reset();
    if (kind === 'start') {
      // A lived-in garden behind the menu: mixed stages, a snail, the duck's
      // cousin visiting (duck only appears once bought — the menu shows the
      // garden at peace).
      Garden.setWeather('sun');
      const plan = [[0, 'cabai', 1], [1, 'kangkung', 0.7], [2, 'tomat', 0.35], [3, 'melon', 0.15], [7, 'cabai', 0.6], [8, 'tomat', 1], [13, 'kangkung', 1], [14, 'melon', 0.8], [19, 'tomat', 0.45], [20, 'cabai', 0.25]];
      for (const [i, k, p] of plan) Garden.plantBed(i, k, p, 0.8);
      Garden.gardenerTo(500, 610);
      state = 'menu';
      return;
    }
    if (kind === 'play') {
      // Day 3, the first rain: beds at every stage, the can in hand mid-
      // garden, snails on the wet beds, a full basket waiting to be sold.
      day = 2;
      Garden.setWeather('rain');
      const plan = [[0, 'cabai', 1, 0.7], [1, 'kangkung', 1, 1], [2, 'tomat', 0.62, 0.9], [3, 'melon', 0.3, 1], [4, 'kangkung', 0.45, 1], [5, null, 0, 0.4], [6, 'tomat', 1, 0.8], [7, 'cabai', 0.2, 0.95], [8, 'melon', 0.85, 1], [9, 'kangkung', 0.12, 1], [12, 'cabai', 0.55, 0.9], [13, 'tomat', 0.05, 1], [14, 'melon', 1, 0.75], [19, 'kangkung', 0.78, 1], [20, 'tomat', 0.4, 0.85]];
      for (const [i, k, p, w] of plan) if (k) Garden.plantBed(i, k, p, w);
      Garden.addSnail(8);
      Garden.addSnail(2);
      Garden.gardenerTo(700, 470);
      Garden.gold = 1240;
      Garden.basket = ['tomat', 'cabai', 'kangkung'];
      dayT = 37;
      state = 'play';
      // Settle a half-second of weather so the rain is actually falling.
      for (let i = 0; i < 30; i++) Garden.update(1 / 60);
      AudioSys.setRain(0); // tableaux are silent stills
      return;
    }
    if (kind === 'end') {
      day = 6;
      Garden.setWeather('sun');
      const plan = [[0, 'melon', 1], [1, 'tomat', 1], [7, 'cabai', 1], [8, 'melon', 0.9], [13, 'tomat', 0.8], [14, 'kangkung', 1], [20, 'cabai', 0.7]];
      for (const [i, k, p] of plan) Garden.plantBed(i, k, p, 0.8);
      Garden.gold = 9350;
      finalGold = 9640;
      Garden.gardenerTo(640, 610);
      state = 'end';
      return;
    }
    state = 'menu';
  }

  // ---- boot ----
  Input.attach(canvas);
  Garden.reset();
  Garden.setWeather('sun');
  if (shot) {
    tableau(shot);
    draw();
    return;
  }
  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 1 / 30) dt = 1 / 30;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
