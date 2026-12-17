(() => {
  "use strict";

  const Engine = window.MoonshotEngine;
  if (!Engine) {
    document.getElementById("game-status").textContent = "GAME ENGINE FAILED TO LOAD";
    return;
  }

  const $ = (id) => document.getElementById(id);
  const canvas = $("game");
  const ctx = canvas.getContext("2d");
  const W = 1100;
  const H = 620;
  const TOTAL_PITCHES = 10;
  const STORAGE_KEY = "moonshot-derby-v2";
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const ui = {
    score: $("score"), best: $("best-score"), roundLabel: $("round-label"),
    pitch: $("pitch-number"), total: $("pitch-total"), recordBest: $("record-best"),
    longest: $("longest-hit"), perfect: $("perfect-count"), overlay: $("overlay"),
    overlayContent: $("overlay-content"), swing: $("swing-button"),
    pause: $("pause-button"), sound: $("sound-toggle"),
    aimLeft: $("aim-left"), aimRight: $("aim-right"), aimValue: $("aim-value"),
    status: $("status-text"), gameStatus: $("game-status"), wind: $("wind-readout"),
    difficulty: $("difficulty-label"), callout: $("callout"), pitchReadout: $("pitch-readout"),
    reset: $("reset-records")
  };

  const clamp = Engine.clamp;
  const rand = (min, max) => Math.random() * (max - min) + min;
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const formatScore = (value) => String(Math.max(0, Math.floor(value))).padStart(6, "0");

  const difficultySettings = {
    rookie: { label: "ROOKIE", speed: 0.86, tolerance: 1.42 },
    pro: { label: "PRO", speed: 1, tolerance: 1 },
    legend: { label: "LEGEND", speed: 1.18, tolerance: 0.76 }
  };

  const pitchTypes = [
    { name: "FOUR-SEAM FASTBALL", short: "4-SEAM", speed: 96, duration: 1.08, breakX: 0, drop: 0 },
    { name: "CURVEBALL", short: "CURVE", speed: 79, duration: 1.35, breakX: 37, drop: 12 },
    { name: "SLIDER", short: "SLIDER", speed: 87, duration: 1.22, breakX: -42, drop: 7 },
    { name: "CHANGEUP", short: "CHANGE", speed: 82, duration: 1.47, breakX: -17, drop: 2 },
    { name: "SINKER", short: "SINKER", speed: 93, duration: 1.16, breakX: 13, drop: 25 }
  ];

  let records = loadRecords();
  let state = "menu";
  let pausedState = "pitch";
  let mode = "derby";
  let difficulty = "pro";
  let score = 0;
  let pitchNumber = 0;
  let combo = 0;
  let bestCombo = 0;
  let bestAtStart = 0;
  let longestThisRun = 0;
  let perfectThisRun = 0;
  let hitsThisRun = 0;
  let aim = 0;
  let currentPitch = null;
  let ball = null;
  let flight = null;
  let particles = [];
  let swingAnimation = 0;
  let resultTimer = 0;
  let calloutTimer = 0;
  let pitchLabelTimer = 0;
  let wind = 4;
  let lastFrame = 0;
  let audioContext = null;
  let soundEnabled = loadSoundPreference();
  let crowdDots = [];
  let stars = [];

  function loadRecords() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return {
        best: Number.isFinite(data.best) ? Math.max(0, data.best) : 0,
        longest: Number.isFinite(data.longest) ? Math.max(0, data.longest) : 0,
        perfect: Number.isFinite(data.perfect) ? Math.max(0, data.perfect) : 0,
        homeRuns: Number.isFinite(data.homeRuns) ? Math.max(0, data.homeRuns) : 0
      };
    } catch (_) {
      return { best: 0, longest: 0, perfect: 0, homeRuns: 0 };
    }
  }

  function loadSoundPreference() {
    try { return localStorage.getItem("moonshot-sound") === "on"; }
    catch (_) { return false; }
  }

  function saveRecords() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); }
    catch (_) { /* Local records are optional when storage is unavailable. */ }
  }

  function saveSoundPreference() {
    try { localStorage.setItem("moonshot-sound", soundEnabled ? "on" : "off"); }
    catch (_) { /* Sound still works for this session. */ }
  }

  function updateHud() {
    ui.score.textContent = formatScore(score);
    ui.best.textContent = formatScore(records.best);
    ui.recordBest.textContent = formatScore(records.best);
    ui.pitch.textContent = pitchNumber;
    ui.total.textContent = mode === "practice" ? "/ ∞" : "/ 10";
    ui.roundLabel.textContent = mode === "practice" ? "PRACTICE" : "DERBY";
    ui.longest.innerHTML = records.longest ? records.longest + " <small>FT</small>" : "— <small>FT</small>";
    ui.perfect.textContent = records.perfect;
    ui.aimValue.textContent = aim === 0 ? "CENTER" : (aim < 0 ? aim + " L" : "+" + aim + " R");
    ui.wind.textContent = (wind >= 0 ? "WIND +" : "WIND ") + wind + " MPH";
    ui.difficulty.textContent = difficultySettings[difficulty].label + (state === "menu" ? " · READY" : " · " + mode.toUpperCase());
    ui.sound.setAttribute("aria-pressed", String(soundEnabled));
    ui.sound.setAttribute("aria-label", soundEnabled ? "Turn sound off" : "Turn sound on");
    ui.sound.title = soundEnabled ? "Sound on" : "Sound off";
    ui.sound.textContent = soundEnabled ? "♫" : "♪";
  }

  function setStatus(message) {
    ui.status.textContent = message.toUpperCase();
  }

  function setGameStatus(message) {
    ui.gameStatus.textContent = message.toUpperCase();
  }

  function showCallout(message, color) {
    ui.callout.textContent = message;
    ui.callout.style.color = color || "#d7f36a";
    ui.callout.classList.add("show");
    calloutTimer = 1.05;
  }

  function hideOverlay() {
    ui.overlay.classList.add("hidden");
  }

  function setOverlay(html) {
    ui.overlayContent.innerHTML = html;
    ui.overlay.classList.remove("hidden");
  }

  function menuOverlay() {
    setOverlay(
      '<div class="overlay-ball" aria-hidden="true">⚾</div>' +
      '<p class="eyebrow">WELCOME TO MOONSHOT PARK</p>' +
      '<h2>READY TO<br><em>GO YARD?</em></h2>' +
      '<p class="overlay-description">Pick your game. Find your timing.<br>Make the crowd remember you.</p>' +
      '<div class="difficulty-picker" role="group" aria-label="Choose difficulty">' +
        '<button type="button" class="difficulty-choice" data-difficulty="rookie" aria-pressed="' + (difficulty === "rookie") + '">ROOKIE</button>' +
        '<button type="button" class="difficulty-choice selected" data-difficulty="pro" aria-pressed="' + (difficulty === "pro") + '">PRO</button>' +
        '<button type="button" class="difficulty-choice" data-difficulty="legend" aria-pressed="' + (difficulty === "legend") + '">LEGEND</button>' +
      '</div>' +
      '<div class="mode-buttons">' +
        '<button class="primary-button" data-mode="derby" type="button">HOME RUN DERBY <span>→</span></button>' +
        '<button class="secondary-button" data-mode="practice" type="button">PRACTICE MODE</button>' +
      '</div>' +
      '<div class="overlay-footnote">NO SIGN-UP · NO ADS · JUST BASEBALL</div>'
    );
  }

  function pauseOverlay() {
    setOverlay(
      '<div class="overlay-ball" aria-hidden="true">Ⅱ</div>' +
      '<p class="eyebrow">TAKE A BREATHER</p>' +
      '<h2>GAME<br><em>PAUSED.</em></h2>' +
      '<p class="overlay-description">Your round is saved right where you left it.</p>' +
      '<div class="mode-buttons">' +
        '<button class="primary-button" data-action="resume" type="button">BACK TO GAME <span>→</span></button>' +
        '<button class="secondary-button" data-action="' + (mode === "practice" ? "finish" : "menu") + '" type="button">' + (mode === "practice" ? "END PRACTICE" : "QUIT TO MENU") + '</button>' +
      '</div>'
    );
  }

  function resultOverlay() {
    const newRecord = score > bestAtStart;
    const title = newRecord ? "NEW PERSONAL BEST" : "DERBY COMPLETE";
    setOverlay(
      '<div class="overlay-ball" aria-hidden="true">🏆</div>' +
      '<p class="eyebrow">FINAL SCORE</p>' +
      '<h2>' + formatScore(score) + '<br><em>' + title + '</em></h2>' +
      '<p class="overlay-description">Longest shot: <strong>' + longestThisRun + ' ft</strong><br>' +
        'Perfect swings: <strong>' + perfectThisRun + '</strong> · Best streak: <strong>' + bestCombo + '</strong></p>' +
      '<div class="mode-buttons">' +
        '<button class="primary-button" data-mode="derby" type="button">RUN IT BACK <span>→</span></button>' +
        '<button class="secondary-button" data-action="menu" type="button">MAIN MENU</button>' +
      '</div>' +
      '<div class="overlay-footnote">YOUR RECORDS HAVE BEEN SAVED ON THIS DEVICE</div>'
    );
    setGameStatus("ROUND COMPLETE");
    setStatus("DERBY COMPLETE");
  }

  function practiceEndOverlay() {
    setOverlay(
      '<div class="overlay-ball" aria-hidden="true">⚾</div>' +
      '<p class="eyebrow">PRACTICE SESSION</p>' +
      '<h2>GOOD<br><em>WORK.</em></h2>' +
      '<p class="overlay-description">You took ' + pitchNumber + ' pitches and scored ' + formatScore(score) + ' points.</p>' +
      '<div class="mode-buttons">' +
        '<button class="primary-button" data-mode="practice" type="button">KEEP PRACTICING <span>→</span></button>' +
        '<button class="secondary-button" data-action="menu" type="button">MAIN MENU</button>' +
      '</div>'
    );
  }

  function startGame(selectedMode) {
    mode = selectedMode === "practice" ? "practice" : "derby";
    score = 0;
    pitchNumber = 0;
    combo = 0;
    bestCombo = 0;
    bestAtStart = records.best;
    longestThisRun = 0;
    perfectThisRun = 0;
    hitsThisRun = 0;
    aim = 0;
    currentPitch = null;
    ball = null;
    flight = null;
    particles = [];
    pitchNumber = 0;
    state = "between";
    wind = Math.round(rand(-8, 11));
    ui.swing.disabled = true;
    ui.aimLeft.disabled = false;
    ui.aimRight.disabled = false;
    ui.pause.disabled = false;
    setGameStatus("GAME IN PROGRESS");
    setStatus("GET READY");
    updateHud();
    hideOverlay();
    resultTimer = 0.75;
    playTone(520, 0.07, "sine", 0.035);
  }

  function returnToMenu() {
    state = "menu";
    currentPitch = null;
    ball = null;
    flight = null;
    particles = [];
    ui.swing.disabled = true;
    ui.pause.disabled = true;
    ui.pause.textContent = "Ⅱ";
    ui.pause.setAttribute("aria-label", "Pause game");
    ui.aimLeft.disabled = true;
    ui.aimRight.disabled = true;
    setGameStatus("STADIUM LIVE");
    setStatus("WAITING FOR FIRST PITCH");
    updateHud();
    menuOverlay();
  }

  function pauseGame() {
    if (state !== "pitch" && state !== "between" && state !== "hit" && state !== "result") return;
    pausedState = state;
    state = "paused";
    ui.swing.disabled = true;
    ui.pause.textContent = "▶";
    ui.pause.setAttribute("aria-label", "Resume game");
    pauseOverlay();
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = pausedState;
    ui.swing.disabled = state !== "pitch";
    ui.pause.textContent = "Ⅱ";
    ui.pause.setAttribute("aria-label", "Pause game");
    hideOverlay();
  }

  function nextPitch(delay) {
    if (mode === "derby" && pitchNumber >= TOTAL_PITCHES) {
      finishGame();
      return;
    }
    state = "between";
    resultTimer = delay === undefined ? 0.68 : delay;
    ui.swing.disabled = true;
    setStatus("NEXT PITCH INCOMING");
  }

  function launchPitch() {
    pitchNumber += 1;
    const config = difficultySettings[difficulty];
    const base = pitchNumber === 1 ? pitchTypes[0] : pitchTypes[Math.floor(Math.random() * pitchTypes.length)];
    const targetX = 500 + rand(-39, 39);
    const startX = 500 + rand(-13, 13);
    const duration = base.duration / config.speed;
    currentPitch = {
      ...base,
      speed: Math.round(base.speed * config.speed),
      startX,
      startY: 175,
      targetX,
      targetY: 472 + rand(-5, 5),
      duration,
      elapsed: 0,
      tolerance: config.tolerance,
      labelTimer: 1.1,
      swung: false
    };
    ball = { ...Engine.getPitchPosition(currentPitch, 0), visible: true, trail: [] };
    flight = null;
    wind = Math.round(rand(-10, 13));
    state = "pitch";
    ui.swing.disabled = false;
    setStatus(base.short + " · " + base.speed + " MPH");
    ui.pitchReadout.textContent = base.name + "  /  " + base.speed + " MPH";
    updateHud();
    playTone(240, 0.045, "triangle", 0.018);
  }

  function adjustAim(direction) {
    if (state !== "pitch" && state !== "between" && state !== "hit" && state !== "result") return;
    aim = clamp(aim + direction * 12, -48, 48);
    updateHud();
    playTone(direction > 0 ? 360 : 320, 0.035, "sine", 0.018);
  }

  function swing() {
    if (state !== "pitch" || !currentPitch || !ball || currentPitch.swung) return;
    currentPitch.swung = true;
    ui.swing.disabled = true;
    swingAnimation = 0.32;

    const result = Engine.evaluateSwing({
      elapsed: currentPitch.elapsed,
      duration: currentPitch.duration,
      x: ball.x,
      sweetSpotX: 500 + aim,
      tolerance: currentPitch.tolerance
    });

    if (result.quality === "miss") {
      combo = 0;
      ball.visible = false;
      state = "result";
      showCallout(currentPitch.elapsed < currentPitch.duration * 0.985 ? "TOO EARLY" : "TOO LATE", "#ff9a70");
      setStatus("SWING AND A MISS · STREAK RESET");
      playTone(120, 0.17, "sawtooth", 0.035);
      resultTimer = 0.98;
      return;
    }

    hitsThisRun += 1;
    combo += 1;
    bestCombo = Math.max(bestCombo, combo);
    if (result.quality === "perfect") perfectThisRun += 1;

    const distance = Engine.calculateDistance(result.power, wind, rand(-7, 7));
    const points = Engine.calculatePoints(distance, result.quality, Math.min(3, 1 + (combo - 1) * 0.12));
    score += points;
    longestThisRun = Math.max(longestThisRun, distance);

    records.longest = Math.max(records.longest, distance);
    records.perfect = Math.max(records.perfect, perfectThisRun);
    if (distance >= 390) records.homeRuns += 1;
    records.best = Math.max(records.best, score);
    saveRecords();

    const launchX = ball.x;
    const launchY = ball.y;
    const angle = (aim / 48) * 0.34 + rand(-0.11, 0.11);
    flight = {
      elapsed: 0,
      duration: 1.1 + distance / 700,
      distance,
      points,
      quality: result.quality,
      power: result.power,
      startX: launchX,
      startY: launchY,
      endX: clamp(500 + Math.sin(angle) * 410 + rand(-45, 45), 70, 1030),
      endY: clamp(250 - result.power * 115 + rand(-18, 18), 65, 255),
      curve: 105 + result.power * 110,
      trail: []
    };
    ball.visible = false;
    state = "hit";

    const callouts = {
      perfect: "PERFECT · BARRELLED!",
      great: "GREAT CONTACT!",
      good: "SOLID CONTACT!",
      weak: "WEAK CONTACT"
    };
    const color = result.quality === "perfect" ? "#d7f36a" : "#f4f2df";
    showCallout(callouts[result.quality], color);
    setStatus(distance + " FT  ·  +" + points.toLocaleString() + " PTS  ·  " + combo + "X STREAK");
    setGameStatus(distance >= 390 ? "HOME RUN!" : "BALL IN PLAY");
    playHitSound(result.quality);
    spawnParticles(launchX, launchY, result.quality === "perfect" ? 38 : 18);
    updateHud();
  }

  function finishGame() {
    state = "gameover";
    ui.swing.disabled = true;
    ui.pause.disabled = true;
    ui.aimLeft.disabled = true;
    ui.aimRight.disabled = true;
    records.best = Math.max(records.best, score);
    records.longest = Math.max(records.longest, longestThisRun);
    records.perfect = Math.max(records.perfect, perfectThisRun);
    saveRecords();
    updateHud();
    resultOverlay();
  }

  function endPractice() {
    if (state !== "paused" && state !== "pitch" && state !== "between" && state !== "hit" && state !== "result") return;
    state = "gameover";
    ui.swing.disabled = true;
    ui.pause.disabled = true;
    ui.aimLeft.disabled = true;
    ui.aimRight.disabled = true;
    records.best = Math.max(records.best, score);
    records.longest = Math.max(records.longest, longestThisRun);
    records.perfect = Math.max(records.perfect, perfectThisRun);
    saveRecords();
    updateHud();
    practiceEndOverlay();
  }

  function resetRecords() {
    records = { best: 0, longest: 0, perfect: 0, homeRuns: 0 };
    saveRecords();
    updateHud();
    setStatus("LOCAL RECORDS RESET");
    playTone(260, 0.06, "sine", 0.025);
  }

  // Short generated tones only play after a user enables sound.
  function getAudioContext() {
    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      audioContext = new AudioContextClass();
    }
    if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
    return audioContext;
  }

  function playTone(frequency, duration, type, volume) {
    if (!soundEnabled) return;
    const audio = getAudioContext();
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const now = audio.currentTime;
    oscillator.type = type || "sine";
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(volume || 0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  function playHitSound(quality) {
    if (quality === "perfect") {
      playTone(660, 0.11, "triangle", 0.045);
      window.setTimeout(() => playTone(880, 0.15, "triangle", 0.035), 85);
    } else if (quality === "great") {
      playTone(520, 0.12, "triangle", 0.04);
    } else {
      playTone(360, 0.11, "sine", 0.035);
    }
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    saveSoundPreference();
    updateHud();
    if (soundEnabled) playTone(660, 0.09, "sine", 0.035);
  }

  // ---------- Canvas stadium ----------
  function setupSceneDetails() {
    crowdDots = [];
    stars = [];
    for (let i = 0; i < 650; i++) {
      crowdDots.push({
        x: rand(0, W), y: rand(130, 275), r: rand(1, 2.4),
        alpha: rand(0.17, 0.62),
        color: ["#e2e5c6", "#c2d1b5", "#d9ab85", "#7fa99a", "#e4d1a5"][i % 5]
      });
    }
    for (let i = 0; i < 70; i++) stars.push({ x: rand(0, W), y: rand(12, 145), r: rand(.4, 1.6), alpha: rand(.13, .58) });
  }

  function roundedRect(x, y, width, height, radius, fill) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + width, y, x + width, y + height, radius);
    ctx.arcTo(x + width, y + height, x, y + height, radius);
    ctx.arcTo(x, y + height, x, y, radius);
    ctx.arcTo(x, y, x + width, y, radius);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function drawSky() {
    const sky = ctx.createLinearGradient(0, 0, 0, 330);
    sky.addColorStop(0, "#102c25");
    sky.addColorStop(.56, "#24533c");
    sky.addColorStop(1, "#6b8060");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const sunset = ctx.createRadialGradient(550, 210, 8, 550, 210, 430);
    sunset.addColorStop(0, "rgba(229,195,119,.26)");
    sunset.addColorStop(1, "rgba(229,195,119,0)");
    ctx.fillStyle = sunset;
    ctx.fillRect(0, 0, W, 410);

    for (const star of stars) {
      ctx.globalAlpha = star.alpha;
      ctx.fillStyle = "#f0e9c9";
      ctx.fillRect(star.x, star.y, star.r, star.r);
    }
    ctx.globalAlpha = 1;
  }

  function drawStands() {
    ctx.fillStyle = "#14271f";
    ctx.beginPath();
    ctx.moveTo(0, 174);
    ctx.quadraticCurveTo(550, 60, W, 174);
    ctx.lineTo(W, 300);
    ctx.quadraticCurveTo(550, 213, 0, 300);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 174);
    ctx.quadraticCurveTo(550, 60, W, 174);
    ctx.lineTo(W, 300);
    ctx.quadraticCurveTo(550, 213, 0, 300);
    ctx.closePath();
    ctx.clip();

    for (let row = 0; row < 5; row++) {
      ctx.fillStyle = row % 2 ? "#1c382b" : "#203e30";
      ctx.fillRect(0, 170 + row * 25, W, 25);
    }
    for (const dot of crowdDots) {
      ctx.globalAlpha = dot.alpha;
      ctx.fillStyle = dot.color;
      ctx.fillRect(dot.x, dot.y, dot.r, dot.r * 2.1);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    ctx.strokeStyle = "rgba(216,231,190,.32)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 174);
    ctx.quadraticCurveTo(550, 60, W, 174);
    ctx.stroke();

    // Stadium floodlights.
    [105, 995].forEach((x, index) => {
      const direction = index === 0 ? 1 : -1;
      ctx.strokeStyle = "#849888";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, 34);
      ctx.lineTo(x + direction * 8, 184);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = "#f1f0d1";
        ctx.fillRect(x - 19 + i * 8, 28, 5, 9);
      }
      const glow = ctx.createRadialGradient(x, 38, 2, x, 38, 100);
      glow.addColorStop(0, "rgba(250,255,215,.22)");
      glow.addColorStop(1, "rgba(250,255,215,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - 100, 0, 200, 145);
    });
  }

  function drawScoreboard() {
    roundedRect(423, 94, 254, 65, 5, "#0b2119");
    ctx.strokeStyle = "rgba(215,243,106,.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(423, 94, 254, 65);
    ctx.textAlign = "center";
    ctx.fillStyle = "#d7f36a";
    ctx.font = "bold 15px Arial, sans-serif";
    ctx.fillText("MOONSHOT PARK", 550, 119);
    ctx.fillStyle = "#adc0a9";
    ctx.font = "9px monospace";
    ctx.fillText("THE HOME OF THE LONG BALL", 550, 138);
    ctx.fillStyle = "rgba(237,242,210,.72)";
    ctx.font = "8px monospace";
    ctx.fillText("EST. 2026", 550, 151);
  }

  function drawField() {
    ctx.fillStyle = "#315d3c";
    ctx.beginPath();
    ctx.moveTo(550, 238);
    ctx.lineTo(1090, 620);
    ctx.lineTo(10, 620);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#3e7148";
    ctx.beginPath();
    ctx.moveTo(550, 268);
    ctx.lineTo(960, 620);
    ctx.lineTo(140, 620);
    ctx.closePath();
    ctx.fill();

    // Mowing stripes follow the outfield perspective.
    for (let i = 0; i < 8; i++) {
      ctx.strokeStyle = i % 2 ? "rgba(11,47,31,.13)" : "rgba(217,235,155,.075)";
      ctx.lineWidth = 25;
      ctx.beginPath();
      ctx.moveTo(550, 270);
      ctx.lineTo(550 + (i - 3.5) * 128, 620);
      ctx.stroke();
    }

    // Warning track and outfield wall.
    ctx.strokeStyle = "#9b9c6d";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(88, 259);
    ctx.quadraticCurveTo(550, 158, 1012, 259);
    ctx.stroke();
    ctx.strokeStyle = "#e1d9ad";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(88, 252);
    ctx.quadraticCurveTo(550, 151, 1012, 252);
    ctx.stroke();

    // The infield diamond.
    ctx.fillStyle = "#a66e4c";
    ctx.beginPath();
    ctx.moveTo(550, 344);
    ctx.lineTo(705, 495);
    ctx.lineTo(550, 590);
    ctx.lineTo(395, 495);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#bd8359";
    ctx.beginPath();
    ctx.moveTo(550, 365);
    ctx.lineTo(680, 491);
    ctx.lineTo(550, 568);
    ctx.lineTo(420, 491);
    ctx.closePath();
    ctx.fill();

    // Grass around the infield arc.
    ctx.strokeStyle = "#4c804b";
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(550, 493, 180, Math.PI, 0);
    ctx.stroke();

    // Foul lines and bases.
    ctx.strokeStyle = "rgba(240,237,213,.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(550, 552);
    ctx.lineTo(87, 243);
    ctx.moveTo(550, 552);
    ctx.lineTo(1013, 243);
    ctx.stroke();

    [[550, 365], [680, 491], [550, 568], [420, 491]].forEach(([x, y]) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#f3efe0";
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
    });

    // Pitcher's mound and rubber.
    ctx.fillStyle = "#b87f55";
    ctx.beginPath();
    ctx.ellipse(550, 349, 51, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#eee5cf";
    ctx.fillRect(543, 342, 14, 3);

    // Home plate.
    ctx.fillStyle = "#f0eddd";
    ctx.beginPath();
    ctx.moveTo(550, 526);
    ctx.lineTo(569, 536);
    ctx.lineTo(563, 552);
    ctx.lineTo(537, 552);
    ctx.lineTo(531, 536);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(239,239,206,.85)";
    ctx.font = "bold 11px monospace";
    ctx.fillText("410", 550, 218);
    ctx.font = "9px monospace";
    ctx.fillText("335", 255, 245);
    ctx.fillText("335", 845, 245);
  }

  function drawPitcher() {
    ctx.save();
    ctx.translate(550, 319);
    ctx.fillStyle = "#172e24";
    ctx.beginPath();
    ctx.arc(0, -32, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-10, -22, 20, 39);
    ctx.strokeStyle = "#172e24";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-6, 11); ctx.lineTo(-17, 35);
    ctx.moveTo(6, 11); ctx.lineTo(19, 33);
    ctx.moveTo(-7, -12); ctx.lineTo(-25, -3);
    ctx.moveTo(7, -12); ctx.lineTo(21, -25);
    ctx.stroke();
    ctx.restore();
  }

  function drawBatter() {
    const x = 452;
    const y = 487;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#091912";
    ctx.beginPath();
    ctx.arc(0, -45, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d4d8c2";
    ctx.fillRect(-17, -59, 33, 9);

    ctx.fillStyle = "#28536b";
    ctx.beginPath();
    ctx.moveTo(-14, -29);
    ctx.lineTo(13, -29);
    ctx.lineTo(20, 14);
    ctx.lineTo(-21, 14);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#15261e";
    ctx.lineWidth = 12;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-10, 8); ctx.lineTo(-18, 43);
    ctx.moveTo(10, 8); ctx.lineTo(23, 41);
    ctx.stroke();

    ctx.strokeStyle = "#d3a77c";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(8, -23); ctx.lineTo(28, -3); ctx.lineTo(39, -18);
    ctx.stroke();

    ctx.save();
    ctx.translate(39, -18);
    const swingProgress = swingAnimation > 0 ? 1 - swingAnimation / .32 : 0;
    const rotation = swingAnimation > 0 ? lerp(-.82, .58, easeOut(clamp(swingProgress, 0, 1))) : -.82;
    ctx.rotate(rotation);
    ctx.strokeStyle = "#bf955d";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -100);
    ctx.stroke();
    ctx.strokeStyle = "#e6c997";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-2, -92); ctx.lineTo(2, -97);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  function drawBall(x, y, radius, rotation) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation || 0);
    ctx.shadowColor = "rgba(255,255,255,.58)";
    ctx.shadowBlur = radius * 1.6;
    const gradient = ctx.createRadialGradient(-radius * .32, -radius * .38, 1, 0, 0, radius);
    gradient.addColorStop(0, "#fffef1");
    gradient.addColorStop(1, "#d8dac9");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#c45c51";
    ctx.lineWidth = Math.max(1, radius * .105);
    ctx.beginPath();
    ctx.arc(-radius * .14, 0, radius * .73, -.9, .9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(radius * .14, 0, radius * .73, Math.PI - .9, Math.PI + .9);
    ctx.stroke();
    ctx.restore();
  }

  function drawPitchGuide() {
    if (state !== "pitch") return;
    ctx.save();
    ctx.strokeStyle = "rgba(215,243,106,.27)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 8]);
    ctx.beginPath();
    ctx.ellipse(550 + aim, 524, 74, 36, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(215,243,106,.15)";
    ctx.beginPath();
    ctx.moveTo(550 + aim, 485);
    ctx.lineTo(550 + aim, 558);
    ctx.moveTo(510 + aim, 524);
    ctx.lineTo(590 + aim, 524);
    ctx.stroke();
    ctx.restore();
  }

  function drawFlight() {
    if (!flight) return;
    const t = clamp(flight.elapsed / flight.duration, 0, 1);
    const x = lerp(flight.startX, flight.endX, t);
    const y = lerp(flight.startY, flight.endY, t) - Math.sin(t * Math.PI) * flight.curve;
    const radius = lerp(14, 3.5, t);

    if (!reducedMotion) {
      flight.trail.push({ x, y, alpha: .44, radius: radius * .55 });
      if (flight.trail.length > 11) flight.trail.shift();
    }
    flight.trail.forEach((point, index) => {
      ctx.globalAlpha = (index / flight.trail.length) * .42;
      ctx.fillStyle = "#fff9d9";
      ctx.beginPath();
      ctx.arc(point.x, point.y, Math.max(1.3, point.radius * (index / flight.trail.length)), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    drawBall(x, y, radius, t * 10);

    if (t > .88 && flight.distance >= 390) {
      ctx.save();
      ctx.globalAlpha = clamp((t - .88) / .12, 0, 1);
      ctx.textAlign = "center";
      ctx.fillStyle = "#f4f1d9";
      ctx.font = "bold 18px Arial, sans-serif";
      ctx.fillText("MOONSHOT  ·  " + flight.distance + " FT", 550, 287);
      ctx.restore();
    }
  }

  function spawnParticles(x, y, amount) {
    if (reducedMotion) return;
    for (let i = 0; i < amount; i++) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(60, 260);
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 65,
        life: rand(.35, .85),
        maxLife: .85,
        size: rand(1.5, 4),
        color: ["#d7f36a", "#f4f1d9", "#f4a16c", "#9bc39b"][i % 4]
      });
    }
  }

  function updateParticles(dt) {
    particles = particles.filter((particle) => {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 190 * dt;
      return particle.life > 0;
    });
  }

  function drawParticles() {
    for (const particle of particles) {
      ctx.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawVignette() {
    const gradient = ctx.createRadialGradient(550, 310, 190, 550, 310, 710);
    gradient.addColorStop(.48, "rgba(1,8,5,0)");
    gradient.addColorStop(1, "rgba(1,8,5,.45)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
  }

  function drawScene() {
    drawSky();
    drawStands();
    drawScoreboard();
    drawField();
    drawPitcher();
    drawBatter();
    drawPitchGuide();
    if (ball && ball.visible && state === "pitch") {
      // Soft trail behind the incoming pitch.
      const p = ball;
      ctx.strokeStyle = "rgba(250,250,227,.23)";
      ctx.lineWidth = Math.max(1, p.radius * .55);
      ctx.beginPath();
      ctx.moveTo(p.x - (p.x - 550) * .07, p.y - 23);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      drawBall(p.x, p.y, p.radius, 0);
    }
    drawFlight();
    drawParticles();
    drawVignette();
  }

  function update(dt) {
    if (calloutTimer > 0) {
      calloutTimer -= dt;
      if (calloutTimer <= 0) ui.callout.classList.remove("show");
    }
    if (swingAnimation > 0) swingAnimation = Math.max(0, swingAnimation - dt);
    updateParticles(dt);

    if (state === "between") {
      resultTimer -= dt;
      if (resultTimer <= 0) launchPitch();
    } else if (state === "pitch" && currentPitch) {
      currentPitch.elapsed += dt;
      currentPitch.labelTimer -= dt;
      const progress = clamp(currentPitch.elapsed / currentPitch.duration, 0, 1);
      const previousX = ball.x;
      Object.assign(ball, Engine.getPitchPosition(currentPitch, progress));
      if (Math.abs(ball.x - previousX) > .1 && !reducedMotion) {
        ball.trail = ball.trail || [];
        ball.trail.push({ x: previousX, y: ball.y });
        if (ball.trail.length > 5) ball.trail.shift();
      }
      if (currentPitch.elapsed >= currentPitch.duration && !currentPitch.swung) {
        currentPitch.swung = true;
        ball.visible = false;
        state = "result";
        combo = 0;
        showCallout("TAKEN · STRIKE", "#ff9a70");
        setStatus("PITCH CROSSED THE PLATE · STREAK RESET");
        playTone(145, .14, "sine", .03);
        resultTimer = .9;
      }
    } else if (state === "hit" && flight) {
      flight.elapsed += dt;
      if (flight.elapsed >= flight.duration) {
        flight = null;
        nextPitch(.55);
      }
    } else if (state === "result") {
      resultTimer -= dt;
      if (resultTimer <= 0) nextPitch(.28);
    }
  }

  function frame(timestamp) {
    const dt = lastFrame ? Math.min((timestamp - lastFrame) / 1000, .04) : 0;
    lastFrame = timestamp;
    if (state !== "paused") update(dt);
    drawScene();
    window.requestAnimationFrame(frame);
  }

  // Overlay actions are delegated so overlays can be replaced without stale handlers.
  ui.overlayContent.addEventListener("click", (event) => {
    const modeButton = event.target.closest("[data-mode]");
    const difficultyButton = event.target.closest("[data-difficulty]");
    const actionButton = event.target.closest("[data-action]");
    if (difficultyButton) {
      difficulty = difficultyButton.dataset.difficulty;
      ui.overlayContent.querySelectorAll("[data-difficulty]").forEach((button) => {
        const selected = button.dataset.difficulty === difficulty;
        button.classList.toggle("selected", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
      updateHud();
      return;
    }
    if (modeButton) {
      startGame(modeButton.dataset.mode);
      return;
    }
    if (actionButton) {
      const action = actionButton.dataset.action;
      if (action === "resume") resumeGame();
      else if (action === "menu") returnToMenu();
      else if (action === "finish") endPractice();
    }
  });

  ui.swing.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    swing();
  });
  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch" || event.pointerType === "pen" || event.button === 0) swing();
  });
  ui.aimLeft.addEventListener("click", () => adjustAim(-1));
  ui.aimRight.addEventListener("click", () => adjustAim(1));
  ui.pause.addEventListener("click", () => {
    if (state === "paused") resumeGame();
    else pauseGame();
  });
  ui.sound.addEventListener("click", toggleSound);
  ui.reset.addEventListener("click", resetRecords);

  window.addEventListener("keydown", (event) => {
    if (event.code === "Escape") {
      if (state === "paused") resumeGame();
      else pauseGame();
      return;
    }
    if ((event.code === "Space" || event.code === "Enter") && !event.repeat) {
      if (state === "menu" || state === "gameover" || state === "paused") return;
      event.preventDefault();
      swing();
    }
    if (!event.repeat && (event.code === "ArrowLeft" || event.code === "KeyA")) {
      event.preventDefault();
      adjustAim(-1);
    }
    if (!event.repeat && (event.code === "ArrowRight" || event.code === "KeyD")) {
      event.preventDefault();
      adjustAim(1);
    }
  });

  // Initial page state.
  setupSceneDetails();
  updateHud();
  setGameStatus("STADIUM LIVE");
  setStatus("WAITING FOR FIRST PITCH");
  ui.swing.disabled = true;
  ui.pause.disabled = true;
  ui.aimLeft.disabled = true;
  ui.aimRight.disabled = true;
  menuOverlay();
  window.requestAnimationFrame(frame);
})();
