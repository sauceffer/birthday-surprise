/* =========================================================
   Space — warping starfield + hyperspace explosion
   ========================================================= */
(function () {
  'use strict';

  var canvas, ctx;
  var W = 0, H = 0, dpr = 1, cx = 0, cy = 0;
  var stars = [], dust = [], comets = [], waves = [];
  var speed = 0.25, targetSpeed = 0.25;
  var tint = 0, tintTarget = 0;
  var pointerX = 0, pointerY = 0, tPointerX = 0, tPointerY = 0;
  var last = 0, raf = 0, running = false;
  var cometTimer = 3.5;
  var coreFlash = 0;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

  function spawnStar(initial) {
    return {
      x: rand(-1, 1),
      y: rand(-1, 1),
      z: initial ? rand(0.035, 1) : rand(0.9, 1),
      px: null,
      py: null,
      hue: Math.random() < 0.16 ? 325 : (Math.random() < 0.12 ? 42 : 205),
      size: rand(0.5, 1.7),
      bright: rand(0.35, 1)
    };
  }

  function spawnDust() {
    return {
      x: Math.random() * W,
      y: Math.random() * H,
      vx: rand(-4, 4),
      vy: rand(2, 9),
      r: rand(0.6, 1.9),
      a: rand(0.08, 0.3)
    };
  }

  function build() {
    var count = clamp(Math.round((W * H) / 3400), 170, 720);
    var dustCount = clamp(Math.round((W * H) / 13000), 30, 110);
    stars = [];
    for (var i = 0; i < count; i++) stars.push(spawnStar(true));
    dust = [];
    for (var j = 0; j < dustCount; j++) dust.push(spawnDust());
    comets = [];
    waves = [];
  }

  function resize() {
    dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    cx = W / 2;
    cy = H / 2;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
  }

  function addWave(delay, dur, width) {
    waves.push({ t: -delay, dur: dur, width: width });
  }

  function drawComet() {
    if (speed > 0.8) return;
    var side = Math.random() < 0.5;
    var x = side ? rand(-40, W * 0.5) : rand(W * 0.5, W + 40);
    var y = rand(-20, H * 0.35);
    comets.push({
      x: x, y: y,
      vx: side ? rand(160, 340) : rand(-340, -160),
      vy: rand(120, 260),
      life: 0,
      dur: rand(1.1, 1.9),
      len: rand(90, 200),
      w: rand(1, 2.2)
    });
  }

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (!last) last = now;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    speed += (targetSpeed - speed) * Math.min(1, dt * 2.4);
    tint += (tintTarget - tint) * Math.min(1, dt * 4);
    pointerX += (tPointerX - pointerX) * Math.min(1, dt * 3.2);
    pointerY += (tPointerY - pointerY) * Math.min(1, dt * 3.2);
    coreFlash = Math.max(0, coreFlash - dt * 1.6);

    ctx.clearRect(0, 0, W, H);

    /* soft galactic glow */
    var glowR = Math.max(W, H) * 0.62;
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    g.addColorStop(0, 'rgba(150, 90, 255, ' + (0.10 + tint * 0.16) + ')');
    g.addColorStop(0.45, 'rgba(255, 95, 168, ' + (0.035 + tint * 0.08) + ')');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.globalCompositeOperation = 'lighter';

    /* dust */
    var sway = Math.sin(now * 0.00013) * 8;
    for (var d = 0; d < dust.length; d++) {
      var du = dust[d];
      du.x += du.vx * dt + pointerX * 2 * dt;
      du.y += du.vy * dt;
      if (du.y > H + 10) { du.y = -10; du.x = Math.random() * W; }
      if (du.x < -10) du.x = W + 10;
      if (du.x > W + 10) du.x = -10;
      ctx.fillStyle = 'rgba(210, 200, 255, ' + du.a * (0.7 + tint * 0.5) + ')';
      ctx.beginPath();
      ctx.arc(du.x + sway, du.y, du.r, 0, Math.PI * 2);
      ctx.fill();
    }

    /* comets */
    cometTimer -= dt;
    if (cometTimer <= 0) {
      cometTimer = rand(4, 10);
      if (!reduced) drawComet();
    }
    for (var c = comets.length - 1; c >= 0; c--) {
      var cm = comets[c];
      cm.life += dt;
      cm.x += cm.vx * dt;
      cm.y += cm.vy * dt;
      var k = cm.life / cm.dur;
      if (k >= 1) { comets.splice(c, 1); continue; }
      var alpha = Math.sin(k * Math.PI) * 0.75;
      var mag = Math.hypot(cm.vx, cm.vy) || 1;
      var tx = cm.x - (cm.vx / mag) * cm.len;
      var ty = cm.y - (cm.vy / mag) * cm.len;
      var lg = ctx.createLinearGradient(cm.x, cm.y, tx, ty);
      lg.addColorStop(0, 'rgba(255, 240, 255, ' + alpha + ')');
      lg.addColorStop(1, 'rgba(255, 180, 230, 0)');
      ctx.strokeStyle = lg;
      ctx.lineWidth = cm.w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cm.x, cm.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, ' + alpha + ')';
      ctx.beginPath();
      ctx.arc(cm.x, cm.y, cm.w * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    /* stars */
    var hw = W / 2, hh = H / 2;
    var parallax = 34;
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      s.z -= dt * speed * (0.16 + (1 - s.z) * 0.9);
      if (s.z <= 0.025) {
        stars[i] = spawnStar(false);
        continue;
      }

      var kk = 1 / s.z;
      var px = cx + s.x * hw * kk + pointerX * parallax * (1 - s.z) + sway * 0.4;
      var py = cy + s.y * hh * kk + pointerY * parallax * (1 - s.z);
      var alpha = clamp(0.09 + (1 - s.z) * 1.4, 0, 1) * s.bright;
      var light = tint > 0.4 ? 96 : (s.hue === 42 ? 82 : 86);

      if (s.px !== null &&
          px > -160 && px < W + 160 && py > -160 && py < H + 160) {
        var dx = px - s.px, dy = py - s.py;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var color = 'hsla(' + (tint > 0.4 ? 315 : s.hue) + ', 100%, ' + light + '%, ' + alpha + ')';

        if (dist < 1.3) {
          var size = s.size * (0.55 + (1 - s.z) * 1.9);
          ctx.fillStyle = color;
          ctx.fillRect(px - size / 2, py - size / 2, size, size);
        } else {
          ctx.strokeStyle = color;
          ctx.lineWidth = clamp(s.size * (0.45 + (1 - s.z) * 2.1), 0.5, 4.4);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s.px, s.py);
          ctx.lineTo(px, py);
          ctx.stroke();
        }

        if (s.z < 0.22 && s.bright > 0.55) {
          ctx.fillStyle = 'hsla(' + (tint > 0.4 ? 320 : s.hue) + ', 100%, 92%, ' + (alpha * 0.22) + ')';
          ctx.beginPath();
          ctx.arc(px, py, clamp(s.size * 4.5, 2, 12), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      s.px = px;
      s.py = py;
    }

    /* explosion waves */
    for (var w = waves.length - 1; w >= 0; w--) {
      var wv = waves[w];
      wv.t += dt;
      if (wv.t < 0) continue;
      var prog = wv.t / wv.dur;
      if (prog >= 1) { waves.splice(w, 1); continue; }
      var rr = prog * Math.max(W, H) * 1.15;
      var wa = Math.pow(1 - prog, 2);
      ctx.strokeStyle = 'rgba(255, ' + Math.round(200 + 40 * (1 - prog)) + ', 245, ' + wa * 0.85 + ')';
      ctx.lineWidth = wv.width * (1 - prog) + 0.6;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
    }

    /* central core flash */
    if (coreFlash > 0.01) {
      var cr = Math.min(W, H) * (0.12 + (1 - coreFlash) * 0.5);
      var cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, cr);
      cg.addColorStop(0, 'rgba(255, 255, 255, ' + (coreFlash * 0.95) + ')');
      cg.addColorStop(0.4, 'rgba(255, 220, 250, ' + (coreFlash * 0.55) + ')');
      cg.addColorStop(1, 'rgba(255, 150, 220, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'source-over';
  }

  window.Space = {
    init: function (el) {
      if (!el || !el.getContext) return;
      canvas = el;
      ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) return;
      resize();
      window.addEventListener('resize', function () {
        clearTimeout(resize._t);
        resize._t = setTimeout(resize, 180);
      });
      window.addEventListener('orientationchange', function () {
        setTimeout(resize, 260);
      });
      window.addEventListener('pointermove', function (e) {
        tPointerX = (e.clientX / W - 0.5) * 2;
        tPointerY = (e.clientY / H - 0.5) * 2;
      }, { passive: true });
      window.addEventListener('pointerdown', function (e) {
        tPointerX = (e.clientX / W - 0.5) * 2;
        tPointerY = (e.clientY / H - 0.5) * 2;
      }, { passive: true });

      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    },

    mode: function (name) {
      if (name === 'warp') { targetSpeed = 2.5; tintTarget = 0.12; }
      else if (name === 'boom') { targetSpeed = 11; tintTarget = 1; }
      else { targetSpeed = 0.25; tintTarget = 0; }
    },

    boom: function () {
      targetSpeed = 12;
      tintTarget = 1;
      coreFlash = 1;
      waves = [];
      addWave(0, 0.9, 3);
      addWave(0.12, 1.15, 2);
      addWave(0.28, 1.4, 1);
      if (speed < 5) speed = 5;
    },

    driftSlow: function () {
      targetSpeed = 0.14;
      tintTarget = 0;
    },

    stop: function () {
      running = false;
      cancelAnimationFrame(raf);
    }
  };
})();
