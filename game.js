// ============================================================
// NTA RUNNER — game.js (Full Screen | Mobile + PC | Offline PWA)
// ============================================================

// ---- DOM References ----
const canvas      = document.getElementById('gameCanvas');
const ctx         = canvas.getContext('2d');
const scoreEl     = document.getElementById('score');
const highscoreEl = document.getElementById('highscore');
const gameOverOverlay = document.getElementById('game-over-overlay');
const placardText = document.getElementById('placard-text');
const restartBtn  = document.getElementById('restart-btn');
const gameContainer = document.getElementById('game-container');

// Optional elements (PWA only — absent in extension popup)
const tapHint     = document.getElementById('tap-hint');
const installBanner = document.getElementById('install-banner');
const installBtn  = document.getElementById('install-btn');
const dismissBtn  = document.getElementById('dismiss-btn');

// ============================================================
// SCREEN-RELATIVE GAME METRICS
// ============================================================
let W = 0, H = 0;
let GROUND_Y    = 0;
let PLAYER_W    = 0;
let PLAYER_H    = 0;
let FOOT_OFFSET = 0;
let OBS_SIZE    = 0;
let INIT_SPEED  = 0;
let gameSpeed   = 0;

// JS-controlled background scroll (synced to game speed)
let bgOffset = 0;

function setupDimensions() {
  W = window.innerWidth;
  H = window.innerHeight;

  canvas.width  = W;
  canvas.height = H;
  canvas.style.width  = '100%';
  canvas.style.height = '100%';
  gameContainer.style.width  = '100%';
  gameContainer.style.height = '100%';

  // Ground at 82% — matches bg.png road on all devices
  GROUND_Y = Math.round(H * 0.82);

  // ── Player size ─────────────────────────────────────────────
  // Use the shorter axis so sprites don't become huge on tall phones
  const shortSide = Math.min(W, H);
  PLAYER_H    = Math.round(Math.min(shortSide * 0.18, 110));
  PLAYER_W    = PLAYER_H;
  FOOT_OFFSET = Math.round(PLAYER_H * 0.08);

  // ── Obstacles ───────────────────────────────────────────────
  OBS_SIZE = Math.round(Math.min(shortSide * 0.13, 100));

  // ── Speed: comfortable on phone, not too fast on desktop ────
  INIT_SPEED = Math.min(Math.max(2.5, W * 0.005), 5);

  // ── Jump physics ────────────────────────────────────────────
  // Mobile: higher arc + snappier (shorter airtime = more responsive)
  // Desktop: slightly longer arc for precision
  const isMobile  = W < 768;
  const peakH     = H * (isMobile ? 0.33 : 0.29);
  const airFrames = isMobile ? 34 : 40;

  player.gravity   = (2 * peakH) / (airFrames * airFrames);
  player.jumpPower = -Math.sqrt(2 * player.gravity * peakH);
  player.w = PLAYER_W;
  player.h = PLAYER_H;
  player.x = Math.round(W * 0.09);
}

// ============================================================
// IMAGE PRELOADER
// ============================================================
const images  = {};
const sources = {
  pRun1:    'assets/1.png',
  pRun2:    'assets/2.png',
  pJump:    'assets/3.png',
  pHit:     'assets/4.png',
  modi:     'assets/5.png',
  paper:    'assets/6.png',
  cash:     'assets/7.png',
  telegram: 'assets/8.png',
  grace:    'assets/10.png',
};

let loadedCount   = 0;
const totalImages = Object.keys(sources).length;

Object.entries(sources).forEach(([key, src]) => {
  const img = new Image();
  img.onload = () => {
    loadedCount++;
    if (loadedCount === totalImages) onAllImagesLoaded();
  };
  img.onerror = () => {
    console.warn(`[NTA] ⚠ Failed to load: ${src}`);
    loadedCount++;
    if (loadedCount === totalImages) onAllImagesLoaded();
  };
  img.src = src;
  images[key] = img;
});

function onAllImagesLoaded() {
  setupDimensions();
  showHomeScreen();
}

// ============================================================
// WEB AUDIO — 8-bit style background music
// ============================================================
let audioCtx     = null;
let musicPlaying = false;
let musicTimeout = null;
let musicNodes   = [];

function initAudio() {
  if (audioCtx) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    console.warn('[NTA] Web Audio not supported', e);
  }
}

const noteFreq = {
  C3: 130.81, G3: 196.00, A3: 220.00, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23,
  G4: 392.00, A4: 440.00, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99,
};

const MELODY = ['C5','E5','G5','E5','C5','G4','A4','B4',
                 'C5','C5','G4','A4','G4','E4','F4','G4'];
const BASS   = ['C3','C3','G3','G3','A3','A3','F4','F4',
                 'C3','C3','G3','G3','A3','A3','F4','F4'];

function scheduleLoop(startTime) {
  if (!audioCtx || !musicPlaying) return;
  const BPM  = 148;
  const beat = 60 / BPM;
  const dur  = beat * 0.45;

  MELODY.forEach((note, i) => {
    const t    = startTime + i * beat;
    const osc  = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = 'square';
    osc.frequency.setValueAtTime(noteFreq[note], t);
    gain.gain.setValueAtTime(0.07, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.start(t);
    osc.stop(t + dur + 0.05);
    musicNodes.push(osc);
  });

  BASS.forEach((note, i) => {
    const t    = startTime + i * beat;
    const osc  = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(noteFreq[note] * 0.5, t);
    gain.gain.setValueAtTime(0.035, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + beat * 0.8);
    osc.start(t);
    osc.stop(t + beat);
    musicNodes.push(osc);
  });

  const loopMs    = (MELODY.length * beat - 0.3) * 1000;
  const nextStart = startTime + MELODY.length * beat;
  musicTimeout = setTimeout(() => scheduleLoop(nextStart), loopMs);
}

function playMusic() {
  if (!audioCtx || musicPlaying) return;
  musicPlaying = true;
  scheduleLoop(audioCtx.currentTime + 0.1);
}

function stopMusic() {
  musicPlaying = false;
  if (musicTimeout) { clearTimeout(musicTimeout); musicTimeout = null; }
  musicNodes.forEach(n => { try { n.stop(0); } catch (_) {} });
  musicNodes = [];
}

// ============================================================
// PLAYER
// ============================================================
const player = {
  x: 0, y: 0, w: 0, h: 0,
  dy: 0, gravity: 0, jumpPower: 0,
  isGrounded: true,
  state: 'run',  // 'run' | 'jump' | 'hit'
};

// ============================================================
// GAME STATE
// ============================================================
let score        = 0;
let isGameOver   = false;
let isHomeScreen = true;
let frameCount   = 0;
let hitAnimFrame = 0;
let obstacles    = [];
let animFrameId  = null;
let highScore    = parseInt(localStorage.getItem('ntaRunnerHighScore') || '0');

if (highscoreEl) highscoreEl.textContent = highScore;

const excuses = [
  'No paper leak happened',
  'High-level committee formed',
  'Ban Telegram!',
  'Exam to be reconducted',
  'Sab Changesi!',
  'NTA pe bharosa karo',
  'System glitch tha bhai',
];

let bribePopup       = null;
const BRIBE_DURATION = 110;
const BRIBE_BONUS    = 100;
const bribeMessages  = [
  '💸 Bribe Done! +100',
  '🤑 Paisa Bolta Hai! +100',
  '😈 System Hacked! +100',
  '🙏 Jugaad Zindabad! +100',
  '🏦 Sarkari Deal! +100',
  '💰 Vote Purchase! +100',
  '🤝 Under the Table! +100',
];

// ============================================================
// INITIAL SETUP
// ============================================================
setupDimensions();

window.addEventListener('resize', () => {
  setupDimensions();
  if (!isHomeScreen && !isGameOver && loadedCount === totalImages) initGame();
});

window.addEventListener('orientationchange', () => {
  setTimeout(() => {
    setupDimensions();
    if (!isHomeScreen && !isGameOver && loadedCount === totalImages) initGame();
  }, 300);
});

// ============================================================
// HOME SCREEN
// ============================================================
function drawHomeScreen() {
  ctx.clearRect(0, 0, W, H);

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0,   '#0f0c29');
  grad.addColorStop(0.5, '#302b63');
  grad.addColorStop(1,   '#24243e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth   = 1;
  for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke(); }
  for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke(); }

  const cx = W / 2;

  // Title
  const titleSize = Math.round(Math.min(W * 0.11, 58));
  ctx.save();
  ctx.textAlign   = 'center';
  ctx.shadowColor = '#e84393';
  ctx.shadowBlur  = 28;
  ctx.fillStyle   = '#ff6ec7';
  ctx.font        = `900 ${titleSize}px 'Courier New', monospace`;
  ctx.fillText('NTA RUNNER', cx, H * 0.18);

  ctx.shadowBlur  = 10;
  ctx.shadowColor = '#f9ca24';
  ctx.fillStyle   = '#f9ca24';
  const subSize   = Math.round(Math.min(W * 0.045, 22));
  ctx.font        = `bold ${subSize}px 'Courier New', monospace`;
  ctx.fillText('Dodge the Controversy! 🎓', cx, H * 0.18 + titleSize * 1.15);
  ctx.restore();

  // Player sprite
  const spriteSize = Math.round(Math.min(W * 0.30, 160));
  if (images.pRun1 && images.pRun1.complete) {
    ctx.drawImage(images.pRun1, cx - spriteSize / 2, H * 0.32, spriteSize, spriteSize);
  }

  // Instruction card
  const cardW  = Math.min(W * 0.82, 340);
  const cardX  = cx - cardW / 2;
  const cardY  = H * 0.60;
  const cardH  = H * 0.22;
  ctx.save();
  ctx.fillStyle   = 'rgba(255,255,255,0.08)';
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth   = 1.5;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(cardX, cardY, cardW, cardH, 14);
  else ctx.rect(cardX, cardY, cardW, cardH);
  ctx.fill(); ctx.stroke();

  const iconSize = Math.round(Math.min(W * 0.06, 26));
  const lineH    = cardH / 4;
  ctx.textAlign  = 'left';
  ctx.shadowBlur = 0;
  ctx.font       = `${iconSize}px sans-serif`;
  ctx.fillStyle  = '#e0e0e0';
  ctx.fillText('📱 TAP screen to jump',         cardX + 18, cardY + lineH * 0.9);
  ctx.fillText('⌨️  SPACE / ↑ to jump',          cardX + 18, cardY + lineH * 1.9);
  ctx.fillStyle = '#ffd32a';
  ctx.fillText('💸 Hit CASH = BRIBE! +100 pts', cardX + 18, cardY + lineH * 2.9);
  ctx.fillStyle = '#aaffaa';
  ctx.fillText('🎵 Music on | Works Offline ✅', cardX + 18, cardY + lineH * 3.85);
  ctx.restore();

  // Pulsing start button
  const pulse   = 0.85 + 0.15 * Math.sin(Date.now() / 350);
  const tapSize = Math.round(Math.min(W * 0.052, 24));
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.textAlign   = 'center';
  ctx.shadowColor = '#00d2ff';
  ctx.shadowBlur  = 16;
  ctx.fillStyle   = '#00d2ff';
  ctx.font        = `bold ${tapSize}px 'Courier New', monospace`;
  ctx.fillText('▶  TAP / SPACE TO START  ◀', cx, H * 0.89);
  ctx.restore();

  // High score
  if (highScore > 0) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font      = `${Math.round(Math.min(W * 0.038, 17))}px 'Courier New', monospace`;
    ctx.fillText(`🏆 Best: ${highScore}`, cx, H * 0.95);
    ctx.restore();
  }
}

let homeLoopId = null;
function runHomeScreen() {
  drawHomeScreen();
  homeLoopId = requestAnimationFrame(runHomeScreen);
}

function showHomeScreen() {
  isHomeScreen = true;
  gameOverOverlay.classList.add('hidden');
  // Restore CSS animation for the home screen backdrop
  gameContainer.style.animation = '';
  gameContainer.style.backgroundPosition = '';
  if (animFrameId) cancelAnimationFrame(animFrameId);
  if (homeLoopId)  cancelAnimationFrame(homeLoopId);
  runHomeScreen();
}

// ============================================================
// INIT & RESET
// ============================================================
function startGame() {
  if (homeLoopId) cancelAnimationFrame(homeLoopId);
  homeLoopId   = null;
  isHomeScreen = false;
  bgOffset     = 0;

  // REMOVE the CSS animation entirely so JS can freely set backgroundPosition.
  // (CSS animations override inline styles — pausing alone is not enough.)
  gameContainer.style.animation = 'none';

  // Unlock & start audio (must happen inside a user-gesture handler)
  initAudio();
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().then(playMusic);
  } else {
    playMusic();
  }

  initGame();
}

function initGame() {
  score        = 0;
  gameSpeed    = INIT_SPEED;
  isGameOver   = false;
  hitAnimFrame = 0;
  frameCount   = 0;
  obstacles    = [];
  bribePopup   = null;

  player.y          = GROUND_Y - PLAYER_H + FOOT_OFFSET;
  player.dy         = 0;
  player.isGrounded = true;
  player.state      = 'run';

  gameOverOverlay.classList.add('hidden');
  gameContainer.classList.remove('paused');
  gameContainer.style.animation = 'none'; // JS controls backgroundPosition
  if (scoreEl) scoreEl.textContent = '0';

  if (animFrameId) cancelAnimationFrame(animFrameId);
  animFrameId = requestAnimationFrame(gameLoop);
}

// ============================================================
// INPUT — FIXED: no double-fire on mobile
// ── Strategy:
//    • keydown → desktop keyboard (Space / ArrowUp)
//    • touchstart → mobile finger taps (passive:false to preventDefault)
//    • mousedown on canvas → desktop mouse clicks ONLY
//      (mousedown does NOT fire for touch, so no double-fire)
// ============================================================

// Debounce guard — prevents the rare case where both touchstart
// and a synthesized mouse event fire in the same 80ms window.
let _lastJump = 0;
function handleJump() {
  const now = Date.now();
  if (now - _lastJump < 80) return;   // ignore duplicate events
  _lastJump = now;

  if (isHomeScreen) { startGame(); return; }
  if (player.isGrounded && !isGameOver) {
    player.dy         = player.jumpPower;
    player.isGrounded = false;
    player.state      = 'jump';
  }
}

// Keyboard — desktop
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    handleJump();
  }
});

// Touch — mobile finger tap (covers the full document)
document.addEventListener('touchstart', (e) => {
  if (e.target === restartBtn) return;
  e.preventDefault();
  handleJump();
}, { passive: false });

// Mouse click — desktop only (mousedown does NOT fire for touch events)
canvas.addEventListener('mousedown', (e) => {
  e.preventDefault();
  handleJump();
});

// ============================================================
// OBSTACLE SPAWNING
// ============================================================
function spawnObstacle() {
  const interval = Math.max(55, 90 - Math.floor(gameSpeed * 4));
  if (frameCount <= 0 || frameCount % interval !== 0) return;

  const types    = ['paper', 'cash', 'telegram', 'grace'];
  const type     = types[Math.floor(Math.random() * types.length)];
  const isFlying = type === 'grace' || type === 'telegram';

  // Flying obstacle height: placed so player must jump, but reachable
  const flyY = GROUND_Y - OBS_SIZE
    - Math.round(H * 0.15)
    - Math.random() * Math.round(H * 0.04);

  const obsY = isFlying ? flyY : (GROUND_Y - OBS_SIZE);
  obstacles.push({ x: W, y: obsY, w: OBS_SIZE, h: OBS_SIZE, type });
}

// ============================================================
// PHYSICS
// ============================================================
function updatePhysics() {
  player.dy += player.gravity;
  player.y  += player.dy;

  const standY = GROUND_Y - PLAYER_H + FOOT_OFFSET;
  if (player.y >= standY) {
    player.y          = standY;
    player.dy         = 0;
    player.isGrounded = true;
    if (!isGameOver) player.state = 'run';
  }

  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obs = obstacles[i];
    obs.x -= gameSpeed;

    const m            = Math.round(PLAYER_W * 0.15);
    const playerBottom = player.y + PLAYER_H - FOOT_OFFSET;

    if (
      player.x + m           < obs.x + obs.w &&
      player.x + PLAYER_W - m > obs.x         &&
      player.y + m           < obs.y + obs.h  &&
      playerBottom - m       > obs.y
    ) {
      if (obs.type === 'cash') {
        score += BRIBE_BONUS;
        if (scoreEl) scoreEl.textContent = score;
        if (score > highScore) {
          highScore = score;
          localStorage.setItem('ntaRunnerHighScore', highScore);
          if (highscoreEl) highscoreEl.textContent = highScore;
        }
        const msg = bribeMessages[Math.floor(Math.random() * bribeMessages.length)];
        bribePopup = {
          text: msg, x: obs.x + obs.w / 2, y: obs.y,
          frame: 0, totalFrames: BRIBE_DURATION,
        };
        obstacles.splice(i, 1);
        continue;
      } else {
        triggerGameOver();
        return;
      }
    }

    if (obs.x + obs.w < 0) obstacles.splice(i, 1);
  }
}

// ============================================================
// RENDERING
// ============================================================
function drawAnimatedLeak(x, y, w, h) {
  hitAnimFrame++;
  const dropW = Math.max(4, Math.round(w * 0.07));
  const feetY = y + h - FOOT_OFFSET;

  ctx.save();
  ctx.fillStyle = '#00a8ff';
  const d1 = (hitAnimFrame * 3) % 26;
  const d2 = ((hitAnimFrame + 8) * 3) % 26;
  ctx.fillRect(x + w * 0.34, feetY - 10 + d1, dropW, dropW + 3);
  ctx.fillRect(x + w * 0.54, feetY - 10 + d2, dropW + 2, dropW + 2);

  const puddleRx = Math.min(w * 0.9, w * 0.15 + hitAnimFrame * 0.5);
  const puddleRy = Math.max(3, Math.round(H * 0.005));
  ctx.fillStyle  = 'rgba(0,168,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(x + w * 0.5, GROUND_Y + puddleRy, puddleRx, puddleRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawComicBubble(x, y) {
  const text = 'My Diaper has Better Protection than NTA!';
  const fs   = Math.max(9, Math.round(Math.min(W, H) * 0.022));
  const bw   = Math.round(W * 0.60);
  const bh   = Math.round(H * 0.048);
  const bx   = Math.max(4, Math.min(x - bw * 0.1, W - bw - 4));
  const by   = y - bh - Math.round(H * 0.022);

  ctx.save();
  ctx.fillStyle   = '#fff';
  ctx.strokeStyle = '#000';
  ctx.lineWidth   = 2;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 5);
  else ctx.rect(bx, by, bw, bh);
  ctx.fill(); ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(bx + bw * 0.28, by + bh);
  ctx.lineTo(x + PLAYER_W * 0.5, y - 4);
  ctx.lineTo(bx + bw * 0.38, by + bh);
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = '#f61313f7';
  ctx.font = `bold ${fs}px "Courier New", monospace`;
  ctx.fillText(text, bx + Math.round(bw * 0.04), by + bh * 0.67);
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, W, H);

  // Ground line
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.lineTo(W, GROUND_Y);
  ctx.strokeStyle = 'rgba(30,30,30,0.75)';
  ctx.lineWidth   = Math.max(2, Math.round(H * 0.003));
  ctx.stroke();

  ctx.fillStyle = 'rgba(80,50,20,0.25)';
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

  // Player sprite
  let sprite;
  if      (player.state === 'hit')  sprite = images.pHit;
  else if (player.state === 'jump') sprite = images.pJump;
  else sprite = (Math.floor(frameCount / 10) % 2 === 0) ? images.pRun1 : images.pRun2;

  if (sprite && sprite.complete && sprite.naturalWidth > 0) {
    ctx.drawImage(sprite, player.x, player.y, PLAYER_W, PLAYER_H);
  }

  if (player.state === 'hit') {
    drawAnimatedLeak(player.x, player.y, PLAYER_W, PLAYER_H);
    drawComicBubble(player.x, player.y);
  }

  // Obstacles
  obstacles.forEach(obs => {
    const img = images[obs.type];
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, obs.x, obs.y, obs.w, obs.h);
    }
  });

  // Bribe popup float-up
  if (bribePopup) {
    const t     = bribePopup.frame / bribePopup.totalFrames;
    const alpha = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
    const rise  = bribePopup.totalFrames * 0.55 * t;
    const fs    = Math.max(13, Math.round(Math.min(W, H) * 0.032));

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font        = `bold ${fs}px "Courier New", monospace`;
    ctx.textAlign   = 'center';
    ctx.shadowColor = '#f9ca24';
    ctx.shadowBlur  = 12;
    ctx.fillStyle   = '#f9ca24';
    ctx.fillText(bribePopup.text, bribePopup.x, bribePopup.y - rise);
    ctx.shadowBlur  = 0;
    ctx.fillStyle   = '#fff';
    ctx.fillText(bribePopup.text, bribePopup.x, bribePopup.y - rise);
    ctx.restore();

    bribePopup.frame++;
    if (bribePopup.frame >= bribePopup.totalFrames) bribePopup = null;
  }
}

// ============================================================
// GAME OVER
// ============================================================
function triggerGameOver() {
  isGameOver   = true;
  player.state = 'hit';

  stopMusic();
  gameContainer.classList.add('paused');

  if (score > highScore) {
    highScore = score;
    localStorage.setItem('ntaRunnerHighScore', highScore);
    if (highscoreEl) highscoreEl.textContent = highScore;
  }

  placardText.textContent = `"${excuses[Math.floor(Math.random() * excuses.length)]}"`;
  setTimeout(() => gameOverOverlay.classList.remove('hidden'), 1800);
}

// ============================================================
// MAIN GAME LOOP
// ============================================================
function gameLoop() {
  if (!isGameOver) {
    frameCount++;
    score++;
    if (scoreEl) scoreEl.textContent = score;
    if (frameCount % 300 === 0) gameSpeed += 0.35;

    // ── Sync background scroll with game speed ─────────────────
    // This matches the visual background movement to obstacle speed.
    bgOffset += gameSpeed;
    gameContainer.style.backgroundPosition = `-${bgOffset % 4000}px 0`;

    updatePhysics();
    spawnObstacle();
  }

  render();

  if (gameOverOverlay.classList.contains('hidden')) {
    animFrameId = requestAnimationFrame(gameLoop);
  }
}

// Restart
restartBtn.addEventListener('click', () => {
  bgOffset = 0;
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume().then(playMusic);
    else playMusic();
  }
  initGame();
});

// ============================================================
// PWA INSTALL PROMPT
// ============================================================
let deferredInstallPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (installBanner) installBanner.classList.remove('hidden');
});

if (installBtn) {
  installBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (installBanner) installBanner.classList.add('hidden');
  });
}

if (dismissBtn) {
  dismissBtn.addEventListener('click', () => {
    if (installBanner) installBanner.classList.add('hidden');
  });
}

window.addEventListener('appinstalled', () => {
  if (installBanner) installBanner.classList.add('hidden');
  deferredInstallPrompt = null;
});

// ============================================================
// SERVICE WORKER REGISTRATION (Offline PWA)
// ============================================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .then(reg => console.log('[SW] Registered:', reg.scope))
      .catch(err => console.error('[SW] Failed:', err));
  });
}