/* =========================================================
   stars.js — Звёздное небо + переключение тем
   ========================================================= */

let starsCanvas, starsCtx, stars = [];
let starsAnimId = null;
let isStarryMode = true;
let shootingInterval = null;
let shootingStars = [];

document.addEventListener('DOMContentLoaded', () => {
  starsCanvas = document.createElement('canvas');
  starsCanvas.className = 'stars-canvas';
  document.body.prepend(starsCanvas);
  starsCtx = starsCanvas.getContext('2d');

  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  const toggleBtn = document.getElementById('theme-toggle');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', toggleTheme);
  }

  const saved = localStorage.getItem('kgd_theme');
  if (saved === 'light') {
    applyLightTheme(toggleBtn);
  } else {
    applyStarryTheme(toggleBtn);
  }
});

function toggleTheme() {
  const btn = document.getElementById('theme-toggle');
  const currentTheme = document.documentElement.getAttribute('data-theme');

  if (currentTheme === 'starry') {
    applyLightTheme(btn);
  } else {
    applyStarryTheme(btn);
  }
}

function applyLightTheme(btn) {
  setStarryMode(false);
  document.documentElement.setAttribute('data-theme', 'light');
  document.body.style.backgroundColor = '#ffffff';
  document.body.style.color = '#2d1b4e';
  if (btn) btn.innerHTML = '<i class="fas fa-star" style="color: #f5c542;"></i>';
  localStorage.setItem('kgd_theme', 'light');
}

function applyStarryTheme(btn) {
  setStarryMode(true);
  document.documentElement.setAttribute('data-theme', 'starry');
  document.body.style.backgroundColor = '#0a0618';
  document.body.style.color = '#f0e8ff';
  if (btn) btn.innerHTML = '<i class="fas fa-sun"></i>';
  localStorage.setItem('kgd_theme', 'starry');
}

function setStarryMode(on) {
  isStarryMode = on;

  if (on) {
    if (starsCanvas) starsCanvas.style.display = 'block';
    generateStars();
    if (starsAnimId === null) animateStars();
    startShootingStars();
  } else {
    stopShootingStars();
    if (starsAnimId) {
      cancelAnimationFrame(starsAnimId);
      starsAnimId = null;
    }
    if (starsCtx) starsCtx.clearRect(0, 0, starsCanvas.width, starsCanvas.height);
    if (starsCanvas) starsCanvas.style.display = 'none';
  }
}

function resizeCanvas() {
  if (!starsCanvas) return;
  starsCanvas.width = window.innerWidth;
  starsCanvas.height = window.innerHeight;
  if (isStarryMode) generateStars();
}

function generateStars() {
  if (!starsCanvas) return;
  stars = [];
  const width = starsCanvas.width;
  const height = starsCanvas.height;
  const count = Math.floor((width * height) / 2500) + 150;

  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 2.0 + 0.3,
      twinkleSpeed: 0.005 + Math.random() * 0.04,
      baseBrightness: 0.15 + Math.random() * 0.7,
      brightness: 0,
      phase: Math.random() * Math.PI * 2
    });
  }
}

function animateStars() {
  if (!starsCanvas || !starsCtx) return;

  if (!isStarryMode) {
    starsCtx.clearRect(0, 0, starsCanvas.width, starsCanvas.height);
    starsAnimId = null;
    return;
  }

  const ctx = starsCtx;
  const width = starsCanvas.width;
  const height = starsCanvas.height;

  ctx.clearRect(0, 0, width, height);

  stars.forEach(star => {
    star.phase += star.twinkleSpeed;
    const normalized = (Math.sin(star.phase) + 1) / 2;
    star.brightness = 0.1 + normalized * star.baseBrightness;

    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${star.brightness})`;
    ctx.fill();

    if (star.radius > 1.5 && star.brightness > 0.35) {
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius * 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${star.brightness * 0.06})`;
      ctx.fill();
    }
  });

  drawShootingStars(ctx);
  starsAnimId = requestAnimationFrame(animateStars);
}

function startShootingStars() {
  stopShootingStars();
  setTimeout(() => { if (isStarryMode) createShootingStar(); }, 800 + Math.random() * 2000);
  shootingInterval = setInterval(() => { if (isStarryMode) createShootingStar(); }, 3000 + Math.random() * 5000);
}

function stopShootingStars() {
  if (shootingInterval) { clearInterval(shootingInterval); shootingInterval = null; }
  shootingStars = [];
}

function createShootingStar() {
  if (!isStarryMode || !starsCanvas) return;

  const width = starsCanvas.width;
  const height = starsCanvas.height;

  const startX = 0.05 * width + Math.random() * 0.85 * width;
  const startY = -0.05 * height + Math.random() * 0.10 * height;

  const angleDeg = 65 + Math.random() * 20;
  const angleRad = angleDeg * Math.PI / 180;

  const fallDistance = 250 + Math.random() * 350;

  const dx = Math.cos(angleRad) * fallDistance;
  const dy = Math.sin(angleRad) * fallDistance;

  const duration = 0.7 + Math.random() * 0.6;
  const brightness = 0.6 + Math.random() * 0.4;
  const tailLength = 80 + Math.random() * 120;

  const shootingStar = {
    x: startX,
    y: startY,
    endX: startX + dx,
    endY: startY + dy,
    angle: angleRad,
    tailLength: tailLength,
    brightness: brightness,
    progress: 0,
    duration: duration,
    age: 0,
    active: true
  };

  shootingStars.push(shootingStar);
  setTimeout(() => { shootingStar.active = false; }, duration * 1000 + 200);
}

function drawShootingStars(ctx) {
  if (!ctx || shootingStars.length === 0) return;

  for (let i = shootingStars.length - 1; i >= 0; i--) {
    const star = shootingStars[i];
    if (!star.active) { shootingStars.splice(i, 1); continue; }

    star.age += 1 / 60;
    star.progress = Math.min(star.age / star.duration, 1);

    const currentX = star.x + (star.endX - star.x) * star.progress;
    const currentY = star.y + (star.endY - star.y) * star.progress;

    let alpha = 0;
    if (star.progress < 0.1) alpha = star.progress / 0.1 * star.brightness;
    else if (star.progress < 0.6) alpha = star.brightness;
    else alpha = star.brightness * (1 - (star.progress - 0.6) / 0.4);

    if (alpha < 0.01) continue;

    const tailX = currentX - Math.cos(star.angle) * star.tailLength;
    const tailY = currentY - Math.sin(star.angle) * star.tailLength;

    const gradient = ctx.createLinearGradient(currentX, currentY, tailX, tailY);
    gradient.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    gradient.addColorStop(0.3, `rgba(255, 255, 255, ${alpha * 0.5})`);
    gradient.addColorStop(1, `rgba(255, 255, 255, 0)`);

    ctx.beginPath();
    ctx.moveTo(currentX, currentY);
    ctx.lineTo(tailX, tailY);
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(currentX, currentY, 2, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(currentX, currentY, 5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.1})`;
    ctx.fill();
  }
}