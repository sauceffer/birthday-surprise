/* =========================================================
   App — the story flow
   ========================================================= */
(function () {
  'use strict';

  var PASSWORD = '130426';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var CINEMA1 = [
    'นี่มันก็นานแล้วนะที่เราอยู่ด้วยกันน...',
    'รู้สึกเหมือนเวลาผ่านไปไวมาก...',
    'นี่คือปีแรกที่เค้าอยู่ด้วยในวันเกิดเธอ',
    'เราผ่านอะไรกันมาเยอะเลยนะ',
    { text: 'และนี่คือสิ่งที่เค้าจะให้', cls: 'gold' }
  ];

  var CINEMA2 = [
    'สิ่งที่เค้าอยากจะให้ในวันเกิด',
    { text: 'ก็คือ...', cls: 'big' }
  ];

  var OUTRO = [
    { text: 'หยอกเล่นน้าา', cls: 'playful' },
    { text: 'และนี่คือสิ่งที่เค้าจะให้', cls: 'gold' }
  ];

  var BLESSING = 'ขอให้มีความสุขมากๆในวันเกิดนะคะ เค้าไม่รู้ของขวัญจะถูกใจมั้ยแต่เค้าตั้งใจให้อ้วนนะ รักมากๆนะะ';

  var HINTS = [
    'รหัสยังไม่ถูกนะ ลองอีกทีนะ 💭',
    'ยังไม่ใช่... คิดถึงวันสำคัญของเราสิ',
    'ไม่ถูกอีกแล้วน้า คำใบ้อยู่นั่นไง',
    'ใจเย็น ๆ ค่อย ๆ คิดนะ ♡',
    'ใกล้แล้วมั้ง? ลองอีกครั้งน้า'
  ];

  /* ---------- dom ---------- */
  var screens = $$('.screen');
  var lockScreen = $('#screen-lock');
  var lockCard = $('#lockCard');
  var lockForm = $('#lockForm');
  var codeInput = $('#codeInput');
  var lockMsg = $('#lockMsg');
  var subs1 = $('#subs1');
  var subs2 = $('#subs2');
  var flash = $('#flash');
  var timecode = $('#timecode');
  var soundToggle = $('#soundToggle');

  var cake = $('#cake');
  var cakeStage = $('#cakeStage');
  var blowBtn = $('#blowBtn');
  var wishBtn = $('#wishBtn');
  var cakeHint = $('#cakeHint');
  var BLOW_HTML = blowBtn.innerHTML;

  var boxesHead = $('#boxesHead');
  var boxesGrid = $('#boxesGrid');
  var boxButtons = $$('.gift-box[data-box]');
  var boxCount = $('#boxCount');
  var boxModal = $('#boxModal');
  var boxModalClose = $('#boxModalClose');
  var boxesOutro = $('#boxesOutro');
  var outroLines = $('#outroLines');
  var toRealGift = $('#toRealGift');

  var giftIntro = $('#giftIntro');
  var giftReveal = $('#giftReveal');
  var finalBox = $('#finalBox');
  var blessing = $('#blessing');
  var replay = $('#replay');
  var heartLayer = $('#heartLayer');

  /* ---------- state ---------- */
  var state = {
    unlocking: false,
    busy: false,
    attempts: 0,
    cakeOut: false,
    boxesDone: false,
    giftOpened: false
  };
  var skipFn = null;

  /* ---------- 3D gift boxes ---------- */

  function buildBox3D(mount) {
    mount.innerHTML = [
      '<span class="box3d">',
        '<span class="box-body">',
          '<span class="bf front"></span>',
          '<span class="bf back"></span>',
          '<span class="bf left"></span>',
          '<span class="bf right"></span>',
          '<span class="bf inner"></span>',
        '</span>',
        '<span class="box-lid">',
          '<span class="bf lf-front"></span>',
          '<span class="bf lf-back"></span>',
          '<span class="bf lf-left"></span>',
          '<span class="bf lf-right"></span>',
          '<span class="bf lf-top">',
            '<span class="bow"><i class="loop a"></i><i class="loop b"></i><i class="knot"></i></span>',
          '</span>',
        '</span>',
      '</span>'
    ].join('');
  }

  $$('.gbox-mount').forEach(buildBox3D);

  function burstAt(el, count) {
    if (!window.FX) return;
    var r = el.getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + r.height * 0.52, {
      count: count || 46,
      power: 340,
      gravity: 640,
      sizeScale: .85,
      lifeScale: .72
    });
  }

  /* ---------- helpers ---------- */

  function showScreen(id) {
    screens.forEach(function (s) {
      var on = s.id === id;
      s.classList.toggle('active', on);
      s.inert = !on;
    });
    document.body.dataset.screen = id.replace('screen-', '');
    document.body.classList.toggle('is-gift', id === 'screen-gift');
  }

  function triggerFlash() {
    flash.classList.remove('on');
    void flash.offsetWidth;
    flash.classList.add('on');
    setTimeout(function () { flash.classList.remove('on'); }, 1400);
  }

  function shake(el) {
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
    setTimeout(function () { el.classList.remove('shake'); }, 700);
  }

  function waitOrSkip(ms) {
    return new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(finish, ms);
      function finish() {
        if (done) return;
        done = true;
        clearTimeout(timer);
        skipFn = null;
        resolve();
      }
      skipFn = finish;
    });
  }

  document.addEventListener('pointerdown', function (e) {
    if (!document.body.classList.contains('cinematic')) return;
    if (e.target.closest('button, a, input, .sound-toggle')) return;
    if (skipFn) skipFn();
  });

  /* grapheme-by-grapheme text reveal */
  function revealText(el, text) {
    var seg = (window.Intl && Intl.Segmenter)
      ? new Intl.Segmenter('th', { granularity: 'grapheme' })
      : null;
    var parts = [];
    if (seg) {
      var it = seg.segment(text);
      for (var s of it) parts.push(s.segment);
    } else {
      parts = Array.from(text);
    }
    el.textContent = '';
    var frag = document.createDocumentFragment();
    parts.forEach(function (ch, i) {
      var span = document.createElement('span');
      span.className = 'g';
      span.textContent = ch === ' ' ? '\u00A0' : ch;
      span.style.setProperty('--i', i);
      frag.appendChild(span);
    });
    el.appendChild(frag);
    return parts.length;
  }

  async function playLines(container, lines, opts) {
    opts = opts || {};
    var isStack = container.classList.contains('stack');
    for (var i = 0; i < lines.length; i++) {
      var item = typeof lines[i] === 'string' ? { text: lines[i] } : lines[i];
      var el = document.createElement('div');
      el.className = 'line' + (isStack ? '' : ' flow') + (item.cls ? ' ' + item.cls : '');
      var inner = document.createElement('p');
      inner.className = 'line-inner';
      el.appendChild(inner);
      container.appendChild(el);

      var n = revealText(inner, item.text);
      var revealMs = Math.min(2600, 380 + n * 30);
      var hold = item.hold != null ? item.hold : (opts.hold != null ? opts.hold : 1100);
      var isLast = i === lines.length - 1;
      await waitOrSkip(revealMs + hold);

      if (!isLast || !opts.keepLast) {
        el.classList.add('out');
        await sleep(reduced ? 120 : 560);
        if (!(opts.keepLast && isLast)) el.remove();
      }
    }
  }

  /* ---------- lock ---------- */

  function lockFail(message) {
    state.attempts++;
    lockMsg.textContent = message;
    lockMsg.classList.add('err');
    codeInput.classList.add('invalid');
    shake(lockCard);
    codeInput.focus();
    codeInput.select();
  }

  codeInput.addEventListener('input', function () {
    codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 6);
    codeInput.classList.remove('invalid');
    if (lockMsg.classList.contains('err')) {
      lockMsg.textContent = 'รหัส 6 หลัก';
      lockMsg.classList.remove('err');
    }
  });

  lockForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (state.unlocking) return;
    var code = codeInput.value.replace(/\D/g, '');
    if (code.length < 6) {
      lockFail('ใส่ให้ครบ 6 หลักก่อนนะ');
      return;
    }
    if (code !== PASSWORD) {
      lockFail(HINTS[Math.min(state.attempts, HINTS.length - 1)]);
      return;
    }

    state.unlocking = true;
    codeInput.blur();
    AudioEngine.init();
    AudioEngine.successChime();
    AudioEngine.startAmbient();

    lockScreen.classList.add('leaving');
    await sleep(reduced ? 200 : 650);

    Space.mode('warp');
    AudioEngine.setWarp(true);
    await sleep(reduced ? 300 : 1100);

    startCinema1();
  });

  /* ---------- cinema 1 ---------- */

  async function startCinema1() {
    showScreen('screen-cinema1');
    document.body.classList.add('cinematic');
    await sleep(reduced ? 120 : 750);
    await playLines(subs1, CINEMA1, { hold: 1200 });
    await sleep(350);
    await explodeTo('screen-cake');
    resetCake();
  }

  async function explodeTo(nextId) {
    AudioEngine.boom();
    Space.boom();
    document.body.classList.add('shake');
    await sleep(reduced ? 120 : 320);
    triggerFlash();
    await sleep(reduced ? 120 : 260);

    document.body.classList.remove('cinematic');
    showScreen(nextId);
    Space.mode('drift');
    AudioEngine.setWarp(false);

    await sleep(reduced ? 200 : 750);
    document.body.classList.remove('shake');
  }

  /* ---------- cake ---------- */

  function resetCake() {
    state.cakeOut = false;
    cake.classList.remove('out');
    wishBtn.disabled = true;
    wishBtn.classList.remove('ready', 'primary');
    wishBtn.classList.add('ghost');
    blowBtn.disabled = false;
    blowBtn.innerHTML = BLOW_HTML;
    cakeHint.classList.remove('success');
    cakeHint.textContent = 'ค่อย ๆ เป่านะ ♡';
  }

  function extinguishCandles() {
    if (state.cakeOut) return;
    state.cakeOut = true;
    cake.classList.add('out');
    AudioEngine.blowOut();

    blowBtn.disabled = true;
    blowBtn.textContent = 'เทียนดับแล้ว ✨';
    cakeHint.classList.add('success');
    cakeHint.textContent = 'ขอให้ทุกคำอธิษฐานเป็นจริงนะ ✨';
    wishBtn.disabled = false;
    wishBtn.classList.remove('ghost');
    wishBtn.classList.add('primary', 'ready');
    setTimeout(function () { wishBtn.focus({ preventScroll: true }); }, 350);
    heartRain(14);
  }

  blowBtn.addEventListener('click', extinguishCandles);
  cakeStage.addEventListener('click', extinguishCandles);
  cakeStage.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      extinguishCandles();
    }
  });

  wishBtn.addEventListener('click', function () {
    if (!state.cakeOut || state.busy) return;
    state.busy = true;
    wishBtn.disabled = true;
    startCinema2();
  });

  /* ---------- cinema 2 ---------- */

  async function startCinema2() {
    Space.mode('warp');
    AudioEngine.setWarp(true);
    showScreen('screen-cinema2');
    document.body.classList.add('cinematic');
    await sleep(reduced ? 150 : 900);
    await playLines(subs2, CINEMA2, { hold: 1700 });
    await sleep(450);
    resetBoxes();
    await explodeTo('screen-boxes');
    state.busy = false;
  }

  /* ---------- boxes ---------- */

  function resetBoxes() {
    state.boxesDone = false;
    state.giftOpened = false;
    boxButtons.forEach(function (b) { b.classList.remove('open'); });
    boxesHead.hidden = false;
    boxesHead.classList.remove('fade');
    boxesGrid.hidden = false;
    boxesGrid.classList.remove('fade');
    boxCount.hidden = false;
    boxCount.textContent = 'เปิดแล้ว 0 / 3';
    boxModal.hidden = true;
    boxesOutro.hidden = true;
    outroLines.innerHTML = '';
    toRealGift.hidden = true;
    toRealGift.disabled = false;
  }

  function openBoxModal() {
    boxModal.hidden = false;
    boxModalClose.focus({ preventScroll: true });
  }

  function closeBoxModal() {
    if (boxModal.hidden) return;
    boxModal.hidden = true;
    var opened = boxButtons.filter(function (b) { return b.classList.contains('open'); }).length;
    boxCount.textContent = 'เปิดแล้ว ' + opened + ' / 3';
    boxCount.style.opacity = '1';
    if (opened >= 3 && !state.boxesDone) {
      state.boxesDone = true;
      state.busy = true;
      setTimeout(playBoxesOutro, 520);
    } else {
      var next = boxButtons.find(function (b) { return !b.classList.contains('open'); });
      if (next) next.focus({ preventScroll: true });
    }
  }

  boxButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (btn.classList.contains('open') || state.busy || !boxModal.hidden) return;
      state.busy = true;
      btn.classList.add('open');
      AudioEngine.boxPop();
      burstAt(btn, 40);
      setTimeout(function () {
        state.busy = false;
        openBoxModal();
      }, 480);
    });
  });

  boxModalClose.addEventListener('click', closeBoxModal);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !boxModal.hidden) closeBoxModal();
  });

  async function playBoxesOutro() {
    boxesHead.classList.add('fade');
    boxesGrid.classList.add('fade');
    boxCount.style.opacity = '0';
    await sleep(520);
    boxesHead.hidden = true;
    boxesGrid.hidden = true;
    boxCount.hidden = true;
    boxesOutro.hidden = false;

    await playLines(outroLines, OUTRO, { hold: 1500, keepLast: true });
    toRealGift.hidden = false;
    toRealGift.focus({ preventScroll: true });
    state.busy = false;
  }

  toRealGift.addEventListener('click', async function () {
    if (state.busy) return;
    state.busy = true;
    toRealGift.disabled = true;
    AudioEngine.setWarp(true);
    Space.mode('warp');
    await sleep(450);
    triggerFlash();
    Space.driftSlow();
    AudioEngine.setWarp(false);
    showScreen('screen-gift');
    resetGift();
    await sleep(500);
    state.busy = false;
    finalBox.focus({ preventScroll: true });
  });

  /* ---------- final gift ---------- */

  function resetGift() {
    state.giftOpened = false;
    giftIntro.hidden = false;
    giftReveal.hidden = true;
    giftReveal.classList.remove('show');
    finalBox.classList.remove('open', 'charging');
    finalBox.disabled = false;
    blessing.textContent = '';
    AudioEngine.stopMelody();
    if (window.FX) FX.clear();
  }

  async function openFinalGift() {
    if (state.giftOpened || state.busy) return;
    state.giftOpened = true;
    state.busy = true;
    finalBox.disabled = true;

    /* 1 — the box starts to charge up */
    finalBox.classList.add('charging');
    AudioEngine.chargeUp();
    await sleep(reduced ? 90 : 700);

    /* 2 — the lid launches: boom, shockwave, sparks */
    finalBox.classList.remove('charging');
    finalBox.classList.add('open');
    AudioEngine.boom();
    Space.boom();
    document.body.classList.add('shake');
    triggerFlash();

    var rect = finalBox.getBoundingClientRect();
    var bx = rect.left + rect.width / 2;
    var by = rect.top + rect.height * 0.46;

    if (window.FX) {
      FX.shock(bx, by, { max: Math.max(window.innerWidth, window.innerHeight) * 0.95, width: 3 });
      FX.burst(bx, by, { count: 200, power: 980, gravity: 420, lift: 70 });
      FX.burst(bx, by, { count: 90, power: 620, gravity: 300, hue: 330 });
      FX.fountain(bx, by, reduced ? 700 : 2600);
      setTimeout(function () {
        if (window.FX) FX.burst(bx, by - 40, { count: 110, power: 720, gravity: 340 });
      }, 280);
    }
    heartRain(20);

    await sleep(reduced ? 260 : 900);
    document.body.classList.remove('shake');
    if (window.FX) FX.burst(bx, by - 30, { count: 120, power: 820, gravity: 380 });
    setTimeout(function () { Space.driftSlow(); }, 900);

    await sleep(reduced ? 120 : 480);

    /* 3 — reveal + Happy Birthday */
    giftIntro.hidden = true;
    giftReveal.hidden = false;
    requestAnimationFrame(function () { giftReveal.classList.add('show'); });
    giftReveal.focus({ preventScroll: true });
    AudioEngine.startMelody();

    await sleep(reduced ? 120 : 700);
    revealText(blessing, BLESSING);

    setTimeout(function () { heartRain(26); }, 600);
    setTimeout(function () { heartRain(20); }, 3000);
    state.busy = false;
  }

  finalBox.addEventListener('click', openFinalGift);

  function heartRain(count) {
    for (var i = 0; i < count; i++) {
      (function (i) {
        var el = document.createElement('span');
        var r = Math.random();
        el.textContent = r < 0.58 ? '♡' : (r < 0.86 ? '♥' : '✦');
        if (Math.random() < 0.34) el.className = 'gold';
        el.style.left = (Math.random() * 100) + 'vw';
        el.style.fontSize = (10 + Math.random() * 18) + 'px';
        el.style.animationDuration = (4.5 + Math.random() * 4) + 's';
        el.style.animationDelay = (Math.random() * 1.8) + 's';
        el.style.setProperty('--sway', (Math.random() * 140 - 70) + 'px');
        heartLayer.appendChild(el);
        setTimeout(function () { el.remove(); }, 12000);
      })(i);
    }
  }

  replay.addEventListener('click', function () {
    AudioEngine.stopMelody();
    if (window.FX) FX.clear();
    window.location.reload();
  });

  /* ---------- chrome ---------- */

  soundToggle.addEventListener('click', function () {
    var muted = AudioEngine.toggleMute();
    soundToggle.setAttribute('aria-pressed', String(!muted));
    soundToggle.setAttribute('aria-label', muted ? 'เปิดเสียง' : 'ปิดเสียง');
  });

  var startedAt = performance.now();
  setInterval(function () {
    var t = performance.now() - startedAt;
    var total = Math.floor(t / 1000);
    var f = Math.floor(((t % 1000) / 1000) * 24);
    var pad = function (n) { return String(n).padStart(2, '0'); };
    timecode.textContent = pad(Math.floor(total / 3600)) + ':' + pad(Math.floor((total % 3600) / 60)) + ':' + pad(total % 60) + ':' + pad(f);
  }, 90);

  /* ---------- boot ---------- */

  showScreen('screen-lock');
  Space.init($('#space'));
  if (window.FX) FX.init($('#fxCanvas'));

  var preload = new Image();
  preload.src = 'assets/gift.jpg';

  setTimeout(function () {
    if (document.activeElement === document.body) codeInput.focus({ preventScroll: true });
  }, 400);
})();
