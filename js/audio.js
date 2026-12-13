/* =========================================================
   Audio — everything is synthesised, no sound files needed
   ========================================================= */
(function () {
  'use strict';

  var ctx = null;
  var master = null;
  var delay = null, feedback = null, wet = null;
  var muted = false;
  var ambientStarted = false;
  var noiseNode = null, noiseFilter = null, noiseGain = null;
  var melodyTimer = null, melodyGain = null, melodyOn = false;
  var melodySources = [];

  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;

    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 22;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;

    master.connect(comp);
    comp.connect(ctx.destination);

    delay = ctx.createDelay(1);
    delay.delayTime.value = 0.36;
    feedback = ctx.createGain();
    feedback.gain.value = 0.34;
    wet = ctx.createGain();
    wet.gain.value = 0.3;
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(master);

    return ctx;
  }

  function now() { return ctx ? ctx.currentTime : 0; }

  function env(gainNode, t, peak, attack, decay) {
    var g = gainNode.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  function tone(freq, t, dur, peak, type, echo) {
    if (!ctx) return;
    var osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    var g = ctx.createGain();
    env(g, t, peak, 0.008, dur);
    osc.connect(g);
    g.connect(master);
    if (echo && wet) g.connect(delay);
    osc.start(t);
    osc.stop(t + dur + 0.08);
  }

  function noiseBuffer(seconds, brownish) {
    var len = Math.floor(ctx.sampleRate * seconds);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    var lastV = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      if (brownish) {
        lastV = (lastV + 0.02 * white) / 1.02;
        data[i] = lastV * 3.2;
      } else {
        data[i] = white;
      }
    }
    return buf;
  }

  function startAmbient() {
    var c = ensure();
    if (!c || ambientStarted) return;
    ambientStarted = true;
    if (c.state === 'suspended') c.resume();

    /* airy rumble */
    var src = c.createBufferSource();
    src.buffer = noiseBuffer(4, true);
    src.loop = true;
    noiseFilter = c.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.value = 320;
    noiseFilter.Q.value = 0.6;
    noiseGain = c.createGain();
    noiseGain.gain.value = 0.055;
    src.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(master);
    noiseNode = src;
    src.start();

    /* slow breathing on the noise */
    var lfo = c.createOscillator();
    lfo.frequency.value = 0.07;
    var lfoGain = c.createGain();
    lfoGain.gain.value = 0.014;
    lfo.connect(lfoGain);
    lfoGain.connect(noiseGain.gain);
    lfo.start();

    /* deep drones */
    [55, 82.41].forEach(function (f, i) {
      var osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.detune.value = i ? 4 : -3;
      var g = c.createGain();
      g.gain.value = i ? 0.014 : 0.026;
      var lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 220;
      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start();

      var breath = c.createOscillator();
      breath.frequency.value = 0.045 + i * 0.017;
      var bg = c.createGain();
      bg.gain.value = i ? 0.005 : 0.009;
      breath.connect(bg);
      bg.connect(g.gain);
      breath.start();
    });

    /* faint high shimmer */
    var shimmer = c.createOscillator();
    shimmer.type = 'sine';
    shimmer.frequency.value = 659.25;
    var sg = c.createGain();
    sg.gain.value = 0.0035;
    shimmer.connect(sg);
    sg.connect(wet || master);
    shimmer.start();
  }

  function setWarp(on) {
    if (!ctx || !ambientStarted) return;
    var t = now();
    if (noiseFilter) {
      noiseFilter.frequency.cancelScheduledValues(t);
      noiseFilter.frequency.linearRampToValueAtTime(on ? 1500 : 320, t + 1.4);
    }
    if (noiseGain) {
      noiseGain.gain.cancelScheduledValues(t);
      noiseGain.gain.linearRampToValueAtTime(on ? 0.1 : 0.055, t + 1.4);
    }
  }

  function boom() {
    var c = ensure();
    if (!c) return;
    if (c.state === 'suspended') c.resume();
    startAmbient();
    var t = now();

    /* big noise blast */
    var src = c.createBufferSource();
    src.buffer = noiseBuffer(2, false);
    var lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.1;
    lp.frequency.setValueAtTime(5400, t);
    lp.frequency.exponentialRampToValueAtTime(90, t + 1.5);
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.75, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
    src.connect(lp);
    lp.connect(g);
    g.connect(master);
    if (delay) g.connect(delay);
    src.start(t);
    src.stop(t + 2.1);

    /* sub drop */
    var sub = c.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(150, t);
    sub.frequency.exponentialRampToValueAtTime(26, t + 1.25);
    var sg = c.createGain();
    env(sg, t, 0.6, 0.012, 1.35);
    sub.connect(sg);
    sg.connect(master);
    sub.start(t);
    sub.stop(t + 1.5);

    /* bright crack */
    var crack = c.createOscillator();
    crack.type = 'triangle';
    crack.frequency.setValueAtTime(1800, t);
    crack.frequency.exponentialRampToValueAtTime(200, t + 0.18);
    var cg = c.createGain();
    env(cg, t, 0.18, 0.004, 0.22);
    crack.connect(cg);
    cg.connect(master);
    crack.start(t);
    crack.stop(t + 0.3);
  }

  function successChime() {
    var c = ensure();
    if (!c) return;
    startAmbient();
    var t = now() + 0.02;
    var notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach(function (f, i) {
      tone(f, t + i * 0.11, 1.6, 0.1, 'sine', true);
      tone(f * 2, t + i * 0.11, 0.9, 0.02, 'triangle', true);
    });
  }

  function boxPop() {
    var c = ensure();
    if (!c) return;
    if (c.state === 'suspended') c.resume();
    var t = now();
    var src = c.createBufferSource();
    src.buffer = noiseBuffer(0.16, false);
    var bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 1.4;
    var g = c.createGain();
    env(g, t, 0.22, 0.003, 0.14);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(t);

    /* gentle "aww" two-note */
    tone(392, t + 0.1, 0.5, 0.05, 'triangle', true);
    tone(311.13, t + 0.34, 0.8, 0.05, 'triangle', true);
  }

  function blowOut() {
    var c = ensure();
    if (!c) return;
    var t = now();
    var src = c.createBufferSource();
    src.buffer = noiseBuffer(0.5, true);
    var lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1800, t);
    lp.frequency.exponentialRampToValueAtTime(240, t + 0.45);
    var g = c.createGain();
    env(g, t, 0.18, 0.02, 0.5);
    src.connect(lp);
    lp.connect(g);
    g.connect(master);
    src.start(t);

    [1046.5, 1318.5, 1568].forEach(function (f, i) {
      tone(f, t + 0.4 + i * 0.1, 1.4, 0.055, 'sine', true);
    });
  }

  function chargeUp() {
    var c = ensure();
    if (!c) return;
    if (c.state === 'suspended') c.resume();
    startAmbient();
    var t = now();

    /* airy riser */
    var src = c.createBufferSource();
    src.buffer = noiseBuffer(1.2, false);
    var bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.2;
    bp.frequency.setValueAtTime(240, t);
    bp.frequency.exponentialRampToValueAtTime(3800, t + 0.98);
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.86);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.12);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    if (delay) g.connect(delay);
    src.start(t);
    src.stop(t + 1.25);

    /* rising pitch */
    var o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(980, t + 0.96);
    var og = c.createGain();
    env(og, t, 0.085, 0.06, 1.02);
    o.connect(og);
    og.connect(master);
    o.start(t);
    o.stop(t + 1.15);
  }

  function startMelody() {
    var c = ensure();
    if (!c) return;
    if (c.state === 'suspended') c.resume();
    if (melodyOn) return;
    startAmbient();

    melodyOn = true;
    melodyGain = c.createGain();
    melodyGain.gain.value = 0.9;
    melodyGain.connect(master);
    if (delay) melodyGain.connect(delay);

    /* "Happy Birthday to You" — music-box arrangement */
    var N = {
      C3: 130.81, G3: 196.00, E4: 329.63,
      G4: 392.00, A4: 440.00, B4: 493.88,
      C5: 523.25, D5: 587.33, E5: 659.25,
      F5: 698.46, G5: 783.99
    };
    var lines = [
      [['G4', .5], ['G4', .5], ['A4', 1], ['G4', 1], ['C5', 1], ['B4', 2]],
      [['G4', .5], ['G4', .5], ['A4', 1], ['G4', 1], ['D5', 1], ['C5', 2]],
      [['G4', .5], ['G4', .5], ['G5', 1], ['E5', 1], ['C5', 1], ['B4', 1], ['A4', 2]],
      [['F5', .5], ['F5', .5], ['E5', 1], ['C5', 1], ['D5', 1], ['C5', 2]]
    ];
    var chords = [
      ['C3', 'E4'],
      ['G3', 'B4'],
      ['C3', 'E4'],
      ['G3', 'C3']
    ];

    var beat = 60 / 92;

    function bell(freq, t, beats) {
      var dur = Math.max(0.55, beats * beat * 1.15);
      var partials = [[1, 0.1, 'sine'], [2, 0.045, 'sine'], [3, 0.018, 'triangle'], [4.2, 0.009, 'sine']];
      partials.forEach(function (pp, i) {
        var osc = c.createOscillator();
        osc.type = pp[2];
        osc.frequency.value = freq * pp[0];
        osc.detune.value = i ? (i % 2 ? 4 : -3) : 0;
        var g = c.createGain();
        var peak = pp[1];
        var life = dur * (1 - i * 0.12);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + life);
        osc.connect(g);
        g.connect(melodyGain);
        osc.start(t);
        osc.stop(t + life + 0.1);
        melodySources.push(osc);
      });
    }

    function pad(freqs, t, dur) {
      freqs.forEach(function (f, i) {
        var osc = c.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = N[f] || f;
        osc.detune.value = i ? 5 : -4;
        var g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(i ? 0.018 : 0.032, t + 0.5);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        var lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 900;
        osc.connect(lp);
        lp.connect(g);
        g.connect(melodyGain);
        osc.start(t);
        osc.stop(t + dur + 0.1);
        melodySources.push(osc);
      });
    }

    function schedulePass(startAt) {
      var t = startAt;
      for (var li = 0; li < lines.length; li++) {
        var line = lines[li];
        var chord = chords[li];
        pad(chord, t, 3.1);
        var lineStart = t;
        for (var ni = 0; ni < line.length; ni++) {
          var note = line[ni];
          bell(N[note[0]], t, note[1]);
          t += note[1] * beat;
        }
        /* tiny breath between phrases */
        if (li < lines.length - 1) t += beat * 0.12;
        void lineStart;
      }
      return t;
    }

    var t0 = now() + 0.25;
    var end = schedulePass(t0);
    /* one more time, quietly, after a short pause */
    schedulePass(end + 1.6);

    melodyTimer = setTimeout(function () {
      if (!melodyOn) return;
      /* keep a faint shimmer alive, then fade out */
      melodyGain.gain.setTargetAtTime(0.0001, now(), 1.6);
      setTimeout(function () {
        melodyOn = false;
        melodySources = [];
      }, 4200);
    }, (end - now() + 1.6) * 1000 + 9000);
  }

  function stopMelody() {
    melodyOn = false;
    if (melodyTimer) clearTimeout(melodyTimer);
    melodyTimer = null;
    if (melodyGain && ctx) {
      try {
        melodyGain.gain.cancelScheduledValues(now());
        melodyGain.gain.setTargetAtTime(0.0001, now(), 0.12);
      } catch (e) { /* ignore */ }
    }
    melodySources.forEach(function (o) {
      try { o.stop(); } catch (e) { /* already stopped */ }
    });
    melodySources = [];
    melodyGain = null;
  }

  function init() {
    var c = ensure();
    if (!c) return;
    if (c.state === 'suspended') c.resume();
  }

  function toggleMute() {
    ensure();
    muted = !muted;
    if (ctx) {
      var t = now();
      master.gain.cancelScheduledValues(t);
      master.gain.linearRampToValueAtTime(muted ? 0.0001 : 0.5, t + 0.25);
    }
    if (!muted && ctx && !ambientStarted) startAmbient();
    return muted;
  }

  window.AudioEngine = {
    init: init,
    startAmbient: startAmbient,
    setWarp: setWarp,
    boom: boom,
    successChime: successChime,
    boxPop: boxPop,
    blowOut: blowOut,
    chargeUp: chargeUp,
    startMelody: startMelody,
    stopMelody: stopMelody,
    toggleMute: toggleMute,
    getContext: function () { return ensure(); },
    isMuted: function () { return muted; }
  };
})();
