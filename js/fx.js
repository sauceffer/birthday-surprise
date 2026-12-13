/* =========================================================
   FX — sparks, confetti, shockwaves on a single canvas
   ========================================================= */
(function () {
  'use strict';

  var canvas = null, ctx = null;
  var W = 0, H = 0, dpr = 1;
  var parts = [], rings = [], timers = [];
  var raf = 0, last = 0, running = false;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var rand = function (a, b) { return a + Math.random() * (b - a); };

  function resize() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawn(x, y, opt) {
    opt = opt || {};
    var angle = opt.angle != null ? opt.angle : rand(0, Math.PI * 2);
    var spread = opt.spread != null ? opt.spread : Math.PI * 2;
    var a = angle + rand(-spread / 2, spread / 2);
    var power = opt.power != null ? opt.power : rand(160, 760);
    var speed = power * rand(0.35, 1);
    var hue = opt.hue != null
      ? opt.hue + rand(-12, 12)
      : (Math.random() < 0.56 ? rand(38, 52) : (Math.random() < 0.6 ? rand(325, 345) : rand(275, 300)));
    var life = rand(0.6, 1.7) * (opt.lifeScale || 1);
    return {
      x: x, y: y,
      px: x, py: y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - (opt.lift || 0),
      g: opt.gravity != null ? opt.gravity : rand(300, 520),
      drag: 0.986,
      life: life,
      max: life,
      size: rand(1.1, 3.2) * (opt.sizeScale || 1),
      hue: hue,
      flick: rand(0, 6.28),
      spark: Math.random() < 0.72
    };
  }

  function burst(x, y, opt) {
    if (!ctx) return;
    opt = opt || {};
    var count = reduced ? Math.min(30, (opt.count || 120) / 3) : (opt.count || 120);
    for (var i = 0; i < count; i++) parts.push(spawn(x, y, opt));
    ensure();
  }

  function fountain(x, y, duration, opt) {
    if (!ctx) return;
    opt = opt || {};
    var start = performance.now();
    var every = reduced ? 90 : 34;
    var timer = setInterval(function () {
      if (performance.now() - start > duration) {
        clearInterval(timer);
        timers = timers.filter(function (t) { return t !== timer; });
        return;
      }
      for (var i = 0; i < (reduced ? 1 : 3); i++) {
        parts.push(spawn(x + rand(-10, 10), y, {
          angle: -Math.PI / 2,
          spread: 1.5,
          power: rand(280, 720),
          gravity: 420,
          lifeScale: 0.9,
          lift: -90,
          hue: Math.random() < 0.7 ? rand(38, 52) : rand(325, 345)
        }));
      }
      ensure();
    }, every);
    timers.push(timer);
  }

  function shock(x, y, opt) {
    if (!ctx) return;
    opt = opt || {};
    rings.push({
      x: x, y: y,
      r: opt.r || 8,
      max: opt.max || Math.max(W, H) * 0.72,
      life: 1,
      speed: opt.speed || 1.6,
      width: opt.width || 2.4,
      hue: opt.hue != null ? opt.hue : 44
    });
    ensure();
  }

  function loop(now) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (!last) last = now;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';

    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }

      p.px = p.x; p.py = p.y;
      p.vy += p.g * dt;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      var k = p.life / p.max;
      var alpha = Math.min(1, k * 1.5);
      var twinkle = p.spark ? (0.55 + 0.45 * Math.sin(now * 0.02 + p.flick)) : 1;
      alpha *= twinkle;

      if (p.spark) {
        ctx.strokeStyle = 'hsla(' + p.hue + ', 100%, 72%, ' + (alpha * 0.9) + ')';
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'hsla(' + p.hue + ', 100%, 68%, ' + alpha + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // bright head
      ctx.fillStyle = 'hsla(' + p.hue + ', 100%, 94%, ' + (alpha * 0.65) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }

    for (var j = rings.length - 1; j >= 0; j--) {
      var r = rings[j];
      r.r += (r.max - r.r) * Math.min(1, dt * r.speed);
      r.life -= dt * 0.8;
      if (r.life <= 0) { rings.splice(j, 1); continue; }
      ctx.strokeStyle = 'hsla(' + r.hue + ', 100%, 82%, ' + (r.life * 0.7) + ')';
      ctx.lineWidth = r.width * r.life + 0.4;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.globalCompositeOperation = 'source-over';

    if (!parts.length && !rings.length) {
      running = false;
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      ctx.clearRect(0, 0, W, H);
    }
  }

  function ensure() {
    if (running) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  window.FX = {
    init: function (el) {
      if (!el || !el.getContext) return;
      canvas = el;
      ctx = canvas.getContext('2d');
      if (!ctx) return;
      resize();
      window.addEventListener('resize', resize);
    },
    burst: burst,
    fountain: fountain,
    shock: shock,
    clear: function () {
      parts = [];
      rings = [];
      timers.forEach(function (t) { clearInterval(t); });
      timers = [];
      if (ctx) ctx.clearRect(0, 0, W, H);
      running = false;
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }
  };
})();
