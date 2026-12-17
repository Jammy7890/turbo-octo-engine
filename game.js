(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const ui = {
    score: $('score'), best: $('best-score'), pitch: $('pitch-number'),
    longest: $('longest-hit'), perfect: $('perfect-count'),
    overlay: $('overlay'), overlayContent: $('overlay-content'),
    start: $('start-button'), swing: $('swing-button'),
    callout: $('callout'), status: $('status-text'), reset: $('reset-records')
  };

  const W = 1000;
  const H = 590;
  const TOTAL_PITCHES = 10;
  const STORAGE_KEY = 'moonshot-derby-records-v1';
  const rand = (min, max) => Math.random() * (max - min) + min;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  let records = loadRecords();
  let state = 'menu';
  let pitchNumber = 0;
  let score = 0;
  let perfectCount = 0;
  let longestHit = 0;
  let pitch = null;
  let ball = null;
  let hitFlight = null;
  let resultTimer = 0;
  let calloutTimer = 0;
  let lastTime = 0;
  let crowdSeed = 0;

  function loadRecords() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        best: Number.isFinite(parsed.best) ? parsed.best : 0,
        longest: Number.isFinite(parsed.longest) ? parsed.longest : 0,
        perfect: Number.isFinite(parsed.perfect) ? parsed.perfect : 0
      };
    } catch (_) {
      return { best: 0, longest: 0, perfect: 0 };
    }
  }

  function saveRecords() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); } catch (_) { /* private browsing may block storage */ }
  }

  function formatScore(value) { return String(Math.max(0, Math.floor(value))).padStart(6, '0'); }

  function updateHud() {
    ui.score.textContent = formatScore(score);
    ui.best.textContent = formatScore(records.best);
    ui.pitch.textContent = pitchNumber;
    const displayedLongest = Math.max(longestHit, records.longest);
    ui.longest.innerHTML = displayedLongest ? `${displayedLongest} <small>FT</small>` : '— <small>FT</small>';
    ui.perfect.textContent = Math.max(perfectCount, records.perfect);
  }

  function setStatus(message) { ui.status.textContent = message.toUpperCase(); }

  function showCallout(message, color) {
    ui.callout.textContent = message;
    ui.callout.style.color = color || '#d7ff56';
    ui.callout.classList.add('show');
    calloutTimer = 1.05;
  }

  function hideOverlay() { ui.overlay.classList.add('hidden'); }
  function showOverlay(html) {
    ui.overlayContent.innerHTML = html;
    ui.overlay.classList.remove('hidden');
    ui.start = $('start-button');
    if (ui.start) ui.start.addEventListener('click', startGame);
  }

  function startGame() {
    score = 0;
    pitchNumber = 0;
    perfectCount = 0;
    longestHit = 0;
    pitch = null;
    ball = null;
    hitFlight = null;
    state = 'ready';
    updateHud();
    hideOverlay();
    ui.swing.disabled = false;
    setStatus('GET READY');
    nextPitch(0.75);
  }

  function nextPitch(delay = 0.65) {
    state = 'between';
    resultTimer = delay;
    ui.swing.disabled = true;
    setStatus('NEXT PITCH INCOMING');
  }

  function launchPitch() {
    if (pitchNumber >= TOTAL_PITCHES) return finishGame();
    pitchNumber += 1;
    const types = [
      { name: 'FASTBALL', duration: 1.06, bend: 0, speed: '96 MPH' },
      { name: 'CURVEBALL', duration: 1.32, bend: -34, speed: '79 MPH' },
      { name: 'CHANGEUP', duration: 1.43, bend: 22, speed: '83 MPH' },
      { name: 'CUTTER', duration: 1.15, bend: 18, speed: '91 MPH' }
    ];
    const chosen = pitchNumber === 1 ? types[0] : types[Math.floor(Math.random() * types.length)];
    const targetX = 500 + rand(-47, 47);
    pitch = {
      ...chosen,
      elapsed: 0,
      duration: chosen.duration,
      startX: 500 + rand(-13, 13),
      targetX,
      targetY: 465 + rand(-5, 5),
      targetTime: chosen.duration,
      swingTaken: false,
      labelTimer: 1.0
    };
    ball = { x: pitch.startX, y: 180, r: 7, visible: true };
    hitFlight = null;
    state = 'pitch';
    ui.swing.disabled = false;
    setStatus(`${chosen.name} · ${chosen.speed}`);
    updateHud();
  }

  function getPitchPosition(t) {
    const eased = t;
    const curve = Math.sin(eased * Math.PI) * pitch.bend;
    return {
      x: lerp(pitch.startX, pitch.targetX, eased) + curve,
      y: lerp(180, pitch.targetY, eased),
      r: lerp(7, 15, eased)
    };
  }

  function swing() {
    if (state !== 'pitch' || !pitch || pitch.swingTaken) return;
    pitch.swingTaken = true;
    ui.swing.disabled = true;
    const timing = Math.abs(pitch.elapsed - pitch.targetTime);
    const position = getPitchPosition(clamp(pitch.elapsed / pitch.duration, 0, 1));
    const horizontalMiss = Math.abs(position.x - 500);
    let quality;
    if (timing <= 0.075 && horizontalMiss < 56) quality = 'perfect';
    else if (timing <= 0.15 && horizontalMiss < 78) quality = 'great';
    else if (timing <= 0.235 && horizontalMiss < 95) quality = 'good';
    else if (timing <= 0.31 && horizontalMiss < 112) quality = 'weak';
    else quality = 'miss';

    if (quality === 'miss') {
      state = 'result';
      ball.visible = false;
      showCallout(timing > 0.31 ? (pitch.elapsed < pitch.targetTime ? 'TOO EARLY' : 'TOO LATE') : 'JUST MISSED', '#ff956c');
      setStatus('SWING AND A MISS');
      resultTimer = 1.05;
      return;
    }

    const timingFactor = clamp(1 - timing / 0.34, 0.16, 1);
    const centerFactor = clamp(1 - horizontalMiss / 150, 0.24, 1);
    const qualityFactor = quality === 'perfect' ? 1 : quality === 'great' ? .86 : quality === 'good' ? .66 : .38;
    const launchScore = timingFactor * centerFactor * qualityFactor;
    const distance = Math.round(lerp(105, 485, launchScore) + rand(-18, 18));
    const points = Math.round(distance * (quality === 'perfect' ? 12 : quality === 'great' ? 9 : quality === 'good' ? 6 : 3));
    score += points;
    if (quality === 'perfect') perfectCount += 1;
    longestHit = Math.max(longestHit, distance);
    records.longest = Math.max(records.longest, longestHit);
    records.perfect = Math.max(records.perfect, perfectCount);
    saveRecords();
    ball.visible = false;
    hitFlight = { elapsed: 0, duration: 1.2 + distance / 650, distance, points, quality, launchScore, startX: position.x, startY: position.y, endX: 500 + rand(-210, 210), endY: lerp(335, 145, launchScore) };
    state = 'hit';
    const messages = { perfect: 'PERFECT · CRUSHED!', great: 'GREAT CONTACT!', good: 'SOLID HIT!', weak: 'WEAK CONTACT' };
    showCallout(messages[quality], quality === 'perfect' ? '#d7ff56' : '#ffffff');
    setStatus(`${distance} FT · +${points.toLocaleString()} PTS`);
    updateHud();
  }

  function finishGame() {
    state = 'gameover';
    ui.swing.disabled = true;
    const newBest = score > records.best;
    if (newBest) records.best = score;
    records.longest = Math.max(records.longest, longestHit);
    records.perfect = Math.max(records.perfect, perfectCount);
    saveRecords();
    updateHud();
    setStatus('DERBY COMPLETE');
    showOverlay(`
      <div class="overlay-icon">🏆</div>
      <p class="eyebrow">FINAL SCORE</p>
      <h2>${formatScore(score)}<br /><em>${newBest ? 'NEW PERSONAL BEST' : 'DERBY COMPLETE'}</em></h2>
      <p>You launched a longest hit of <strong>${longestHit || 0} ft</strong> and landed <strong>${perfectCount}</strong> perfect swing${perfectCount === 1 ? '' : 's'}.</p>
      <button class="primary-button" id="start-button">PLAY AGAIN <span>→</span></button>
      <span class="microcopy">YOUR RECORD IS SAVED ON THIS DEVICE</span>
    `);
  }

  function resetRecords() {
    records = { best: 0, longest: 0, perfect: 0 };
    saveRecords();
    updateHud();
    if (state === 'menu') setStatus('RECORDS RESET');
  }

  // ---------- Stadium illustration ----------
  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#173f50');
    sky.addColorStop(.46, '#32606a');
    sky.addColorStop(.47, '#29513e');
    sky.addColorStop(1, '#102e2b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Stadium lights and late-evening glow.
    const glow = ctx.createRadialGradient(500, 110, 5, 500, 110, 360);
    glow.addColorStop(0, 'rgba(218,255,205,.18)');
    glow.addColorStop(1, 'rgba(218,255,205,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(100, 0, 800, 350);

    drawStands();
    drawField();
    drawScoreboard();
    drawPlayers();
  }

  function drawStands() {
    ctx.fillStyle = '#102937';
    ctx.beginPath();
    ctx.moveTo(0, 165); ctx.quadraticCurveTo(500, 70, 1000, 165);
    ctx.lineTo(1000, 280); ctx.quadraticCurveTo(500, 204, 0, 280); ctx.closePath(); ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 165); ctx.quadraticCurveTo(500, 70, 1000, 165); ctx.lineTo(1000, 280); ctx.quadraticCurveTo(500, 204, 0, 280); ctx.closePath(); ctx.clip();
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 76; col++) {
        const x = col * 14 + (row % 2) * 5;
        const y = 148 + row * 22 + Math.abs(x - 500) * .045;
        const colors = ['#d7a47d', '#d6e2d4', '#6c9db0', '#e1c5a4', '#a7b8c6', '#d7e18b'];
        ctx.fillStyle = colors[(col * 7 + row * 3 + crowdSeed) % colors.length];
        ctx.globalAlpha = .38 + ((col + row) % 4) * .08;
        ctx.fillRect(x, y, 5, 8);
        ctx.fillStyle = '#132b39';
        ctx.fillRect(x, y + 8, 5, 4);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    ctx.strokeStyle = 'rgba(192,225,220,.28)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 165); ctx.quadraticCurveTo(500, 70, 1000, 165); ctx.stroke();

    // Light towers.
    [100, 900].forEach((x) => {
      ctx.strokeStyle = '#78949a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x, 30); ctx.lineTo(x + (x < 500 ? -10 : 10), 180); ctx.stroke();
      ctx.fillStyle = 'rgba(237,255,220,.88)';
      for (let i = 0; i < 5; i++) ctx.fillRect(x - 18 + i * 8, 24, 5, 8);
      const g = ctx.createRadialGradient(x, 35, 2, x, 35, 90);
      g.addColorStop(0, 'rgba(238,255,220,.16)'); g.addColorStop(1, 'rgba(238,255,220,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 90, 0, 180, 130);
    });
  }

  function drawField() {
    ctx.fillStyle = '#28543a';
    ctx.beginPath(); ctx.moveTo(500, 218); ctx.lineTo(972, 590); ctx.lineTo(28, 590); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#397044';
    ctx.beginPath(); ctx.moveTo(500, 244); ctx.lineTo(862, 590); ctx.lineTo(138, 590); ctx.closePath(); ctx.fill();
    // Mowed stripes.
    for (let i = 0; i < 7; i++) {
      const spread = 40 + i * 28;
      ctx.strokeStyle = i % 2 ? 'rgba(13,49,36,.12)' : 'rgba(191,217,133,.08)';
      ctx.lineWidth = 23;
      ctx.beginPath(); ctx.moveTo(500, 246); ctx.lineTo(500 - spread * 2, 590); ctx.moveTo(500, 246); ctx.lineTo(500 + spread * 2, 590); ctx.stroke();
    }
    // Infield dirt.
    ctx.fillStyle = '#b47a4e';
    ctx.beginPath(); ctx.moveTo(500, 346); ctx.lineTo(642, 488); ctx.lineTo(500, 570); ctx.lineTo(358, 488); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c28b5b';
    ctx.beginPath(); ctx.moveTo(500, 365); ctx.lineTo(612, 477); ctx.lineTo(500, 545); ctx.lineTo(388, 477); ctx.closePath(); ctx.fill();
    // Bases.
    [[500, 366], [612, 477], [500, 545], [388, 477]].forEach(([x, y], i) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#f3eee0'; ctx.fillRect(-7, -7, 14, 14); ctx.restore();
    });
    // Pitcher's mound and home plate.
    ctx.fillStyle = '#c58d5d'; ctx.beginPath(); ctx.ellipse(500, 345, 46, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#eee9dc';
    ctx.beginPath(); ctx.moveTo(500, 493); ctx.lineTo(516, 501); ctx.lineTo(511, 518); ctx.lineTo(489, 518); ctx.lineTo(484, 501); ctx.closePath(); ctx.fill();
    // Foul lines.
    ctx.strokeStyle = 'rgba(241,239,217,.76)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(500, 510); ctx.lineTo(95, 230); ctx.moveTo(500, 510); ctx.lineTo(905, 230); ctx.stroke();
    // Outfield wall.
    ctx.strokeStyle = '#c5c5a0'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(105, 246); ctx.quadraticCurveTo(500, 170, 895, 246); ctx.stroke();
    ctx.fillStyle = '#d7ff56'; ctx.font = 'bold 11px DM Mono, monospace'; ctx.textAlign = 'center';
    ctx.fillText('410', 500, 220); ctx.fillText('335', 240, 240); ctx.fillText('335', 760, 240);
  }

  function drawScoreboard() {
    ctx.fillStyle = '#0c2633';
    ctx.fillRect(414, 93, 172, 58);
    ctx.strokeStyle = 'rgba(215,255,86,.4)'; ctx.lineWidth = 1; ctx.strokeRect(414, 93, 172, 58);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d7ff56'; ctx.font = 'bold 12px Barlow Condensed, sans-serif'; ctx.fillText('MOONSHOT PARK', 500, 113);
    ctx.fillStyle = '#b8cbd0'; ctx.font = '9px DM Mono, monospace'; ctx.fillText('HOME OF THE LONG BALL', 500, 130);
    ctx.fillStyle = 'rgba(238,255,220,.7)'; ctx.font = '8px DM Mono, monospace'; ctx.fillText('PLAY BALL', 500, 143);
  }

  function drawPlayers() {
    // Simplified pitcher silhouette.
    ctx.save();
    ctx.translate(500, 322);
    ctx.fillStyle = '#172b3a';
    ctx.beginPath(); ctx.arc(0, -29, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-9, -19, 18, 36);
    ctx.strokeStyle = '#172b3a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, 11); ctx.lineTo(-14, 31); ctx.moveTo(5, 11); ctx.lineTo(16, 29); ctx.moveTo(-6, -11); ctx.lineTo(-22, 0); ctx.moveTo(6, -11); ctx.lineTo(20, -23); ctx.stroke();
    ctx.restore();
    // Batter at lower left of plate.
    ctx.save(); ctx.translate(430, 470);
    ctx.fillStyle = '#0a1c2a';
    ctx.beginPath(); ctx.arc(0, -43, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e5e9dd'; ctx.fillRect(-18, -58, 34, 11);
    ctx.fillStyle = '#1b4960'; ctx.beginPath(); ctx.moveTo(-13, -27); ctx.lineTo(14, -27); ctx.lineTo(21, 15); ctx.lineTo(-20, 15); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#122737'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(-17, 42); ctx.moveTo(10, 8); ctx.lineTo(22, 39); ctx.stroke();
    ctx.strokeStyle = '#d4b27e'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(8, -20); ctx.lineTo(26, -2); ctx.lineTo(37, -13); ctx.stroke();
    // Bat.
    ctx.save(); ctx.translate(35, -14); ctx.rotate(-.72);
    ctx.strokeStyle = '#c99b5d'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -87); ctx.stroke();
    ctx.strokeStyle = '#ead0a0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-2, -80); ctx.lineTo(2, -85); ctx.stroke();
    ctx.restore(); ctx.restore();
  }

  function drawPitchLabel() {
    if (!pitch || pitch.labelTimer <= 0 || state !== 'pitch') return;
    ctx.save();
    ctx.fillStyle = 'rgba(4,17,27,.72)';
    ctx.fillRect(28, 28, 146, 30);
    ctx.fillStyle = '#d7ff56'; ctx.font = '10px DM Mono, monospace'; ctx.textAlign = 'left';
    ctx.fillText(`${pitch.name}  /  ${pitch.speed}`, 40, 47);
    ctx.restore();
  }

  function drawBall(x, y, radius) {
    ctx.save();
    ctx.shadowColor = 'rgba(255,255,255,.85)'; ctx.shadowBlur = 18;
    const gradient = ctx.createRadialGradient(x - radius * .3, y - radius * .35, 1, x, y, radius);
    gradient.addColorStop(0, '#ffffff'); gradient.addColorStop(1, '#d8d8c9');
    ctx.fillStyle = gradient;
    ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#c95f58'; ctx.lineWidth = Math.max(1, radius * .11);
    ctx.beginPath(); ctx.arc(x - radius * .1, y, radius * .72, -.85, .85); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + radius * .1, y, radius * .72, Math.PI - .85, Math.PI + .85); ctx.stroke();
    ctx.restore();
  }

  function drawBattingGuide() {
    if (state !== 'pitch') return;
    ctx.save();
    ctx.strokeStyle = 'rgba(215,255,86,.25)'; ctx.lineWidth = 1; ctx.setLineDash([4, 7]);
    ctx.beginPath(); ctx.ellipse(500, 466, 68, 39, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]); ctx.restore();
  }

  function drawHitFlight() {
    if (!hitFlight) return;
    const t = clamp(hitFlight.elapsed / hitFlight.duration, 0, 1);
    const x = lerp(hitFlight.startX, hitFlight.endX, t);
    const arc = Math.sin(t * Math.PI) * (105 + hitFlight.launchScore * 130);
    const y = lerp(hitFlight.startY, hitFlight.endY, t) - arc;
    const r = lerp(13, 4, t);
    // Ball trail.
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x - (x - hitFlight.startX) * .09, y + 25); ctx.stroke();
    ctx.restore();
    drawBall(x, y, r);
    if (t >= 1) {
      ctx.save(); ctx.fillStyle = '#f3f6f4'; ctx.textAlign = 'center'; ctx.font = 'bold 16px Barlow Condensed, sans-serif';
      ctx.fillText(`${hitFlight.distance} FT`, 500, 286); ctx.restore();
    }
  }

  function drawScene() {
    drawBackground();
    drawBattingGuide();
    drawPitchLabel();
    if (ball && ball.visible && state === 'pitch') drawBall(ball.x, ball.y, ball.r);
    drawHitFlight();
    // Soft vignette.
    const vignette = ctx.createRadialGradient(500, 320, 180, 500, 320, 650);
    vignette.addColorStop(.55, 'rgba(2,9,14,0)'); vignette.addColorStop(1, 'rgba(2,9,14,.42)');
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
  }

  function update(dt) {
    if (calloutTimer > 0) {
      calloutTimer -= dt;
      if (calloutTimer <= 0) ui.callout.classList.remove('show');
    }
    if (state === 'between') {
      resultTimer -= dt;
      if (resultTimer <= 0) launchPitch();
    } else if (state === 'pitch' && pitch) {
      pitch.elapsed += dt;
      pitch.labelTimer -= dt;
      const t = clamp(pitch.elapsed / pitch.duration, 0, 1);
      Object.assign(ball, getPitchPosition(t));
      if (pitch.elapsed >= pitch.duration && !pitch.swingTaken) {
        pitch.swingTaken = true;
        ball.visible = false;
        state = 'result';
        ui.swing.disabled = true;
        showCallout('TAKEN · STRIKE', '#ff956c');
        setStatus('PITCH CROSSED THE PLATE');
        resultTimer = 1.0;
      }
    } else if (state === 'hit' && hitFlight) {
      hitFlight.elapsed += dt;
      if (hitFlight.elapsed >= hitFlight.duration) {
        hitFlight = null;
        nextPitch(.85);
      }
    } else if (state === 'result') {
      resultTimer -= dt;
      if (resultTimer <= 0) nextPitch(.3);
    }
  }

  function frame(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000 || 0, .04);
    lastTime = timestamp;
    update(dt);
    drawScene();
    requestAnimationFrame(frame);
  }

  // Controls work with keyboard, mouse, touch, and stylus.
  ui.swing.addEventListener('pointerdown', (event) => { event.preventDefault(); swing(); });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' || event.pointerType === 'pen' || event.button === 0) swing();
  });
  window.addEventListener('keydown', (event) => {
    if ((event.code === 'Space' || event.code === 'Enter') && !event.repeat) {
      if (state === 'menu' || state === 'gameover') return;
      event.preventDefault(); swing();
    }
  });
  ui.start.addEventListener('click', startGame);
  ui.reset.addEventListener('click', resetRecords);

  updateHud();
  setStatus('WAITING FOR FIRST PITCH');
  crowdSeed = Math.floor(Math.random() * 6);
  requestAnimationFrame(frame);
})();
