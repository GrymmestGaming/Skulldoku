/* Skulldoku game UI and logic. Classic script, no modules. */
(function () {
  'use strict';

  const { generatePuzzle } = globalThis.SkulldokuPuzzle;

  // Region colors. Texture tex-N.jpg pairs with COLORS[N]: 2 = lava, 3 = ice, 4 = pus, 7 = fire.
  const COLORS = ['#4d4db6', '#1a756a', '#9c3333', '#63a2c4', '#9a8425', '#7543a3', '#347a46', '#a55325', '#4f6c82'];
  const BOUNDARY = '#0b0816';
  const GRID_LINE = 'rgba(11, 8, 22, 0.26)';
  const MAX_LIVES = 3;
  const DEMON_IMG = 'img/fire-demon.webp';
  const HINTS_KEY = 'skulldoku_hint_tallies';
  const SCORES_KEY = 'skulldoku_scores_v1';
  const START_HINTS = 3;
  const HINT_TYPES = ['reveal', 'explain', 'demon', 'undo'];
  const HINT_NAMES = { reveal: 'Reveal', explain: 'Explain', demon: 'Fire Demon', undo: 'Undo' };
  const REWARD_ORDER = ['demon', 'explain', 'reveal'];
  const UNDO_WINS_FOR_HINT = 3;
  // Time limits are for a 5×5 board: +10 s per extra row, +30 s for Medium, +60 s for Easy.
  const DIFFS = {
    easy: { name: 'Easy', base: 600, shift: 60 },
    medium: { name: 'Medium', base: 800, shift: 30 },
    hard: { name: 'Hard', base: 1000, shift: 0 },
  };
  const DIFF_KEYS = ['easy', 'medium', 'hard'];
  const SIZES = [5, 6, 7, 8, 9];
  const DOUBLE_TAP_MS = 420;
  const MYEH_KEY = 'skulldoku_myeh_last';
  const VOLUME_KEY = 'skulldoku_volume';
  const DEFAULT_VOLUME = 0.7;
  // Wrong-skull buzz: the recording lowered 3 semitones, distorted, low-passed
  // and sped up to 0.28 s. Both sound files are loud on their own (peak near
  // full scale), so the app volume scales them straight from 0 to 1.
  const ERROR_FILE = 'audio/error-buzz-fixed.mp3';
  // Synth sounds get a gain boost, then a soft limiter, so 100% volume is loud and clean.
  const SYNTH_BOOST = 6.5;

  // Normal skull tiles. All files are 1:1 squares. One photo per region, in rotation.
  // Letter sheet: A to G are the cutout photos; H is the gold skull.
  const SKULL_IMAGES = [
    'img/skull-tribal.webp',
    'img/skull-tribal3.webp',
    'img/skull-tribal4.webp',
    'img/skull-tribal5.webp',
    'img/skull-tribal6.webp',
    'img/skull-tribal7.webp',
    'img/skull-tribal11.webp',
    'img/skull-gold.webp',
  ];
  // Letter sheet I: only for skulls given by a hint (reveal, fire demon or explain).
  const HINT_SKULL_IMG = 'img/skull-mask.webp';
  const ICON_TRIBAL = '<img class="panel-img" src="img/skull-tribal.webp" alt="" draggable="false">';
  const ICON_GOLD = '<img class="panel-img" src="img/skull-gold.webp" alt="" draggable="false">';

  const X_SVG =
    '<svg class="x-svg" viewBox="0 0 64 64" aria-hidden="true">' +
    '<path d="M15 15 49 49M49 15 15 49" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round"/>' +
    '</svg>';

  const TOMB_SVG =
    '<svg class="tomb-svg" viewBox="0 0 64 64" aria-hidden="true">' +
    '<path d="M15 56V29c0-10.5 7.5-18 17-18s17 7.5 17 18v27Z" fill="#a7adb8" stroke="#565b66" stroke-width="3"/>' +
    '<path d="M15 56V29c0-10.5 7.5-18 17-18" fill="none" stroke="#d5dae2" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>' +
    '<path d="M32 21v17M24 29h16" fill="none" stroke="#3e424b" stroke-width="5" stroke-linecap="round"/>' +
    '<rect x="9" y="53" width="46" height="7" rx="2.5" fill="#767c88"/>' +
    '</svg>';

  const CANDLE_SVG =
    '<svg class="candle-svg" viewBox="0 0 28 44" aria-hidden="true">' +
    '<path class="candle-flame" d="M14 2c4 5.5 5.2 8.2 2.6 11.6-1.3 1.7-4 1.7-5.2 0C8.8 10.2 10 7.5 14 2Z" fill="#ffa42e"/>' +
    '<path class="candle-flame-core" d="M14 7.5c1.8 2.3 2.3 3.7 1.2 5.1-.6.8-1.8.8-2.4 0-1.1-1.4-.6-2.8 1.2-5.1Z" fill="#fff0a8"/>' +
    '<rect class="candle-wick" x="13.2" y="14" width="1.6" height="5" rx="0.8" fill="#2a2030"/>' +
    '<rect class="candle-body" x="7" y="18" width="14" height="22" rx="2.5" fill="#ecdcb4"/>' +
    '<path class="candle-wax" d="M7 22.5c2.4 2.6 3.8-1.2 6.2 0 2.2 1.1 3.2 2.4 5.2 0.6 1.4-1.2 1.6-3.6 1.6-4.6V18H7v4.5Z" fill="#f9efd6"/>' +
    '<rect class="candle-smoke" x="13.2" y="5" width="1.6" height="9" rx="0.8" fill="#8f86a8" opacity="0"/>' +
    '</svg>';

  const el = {
    logoBtn: document.getElementById('logoBtn'),
    board: document.getElementById('board'),
    lives: document.getElementById('lives'),
    timer: document.getElementById('timer'),
    gameTag: document.getElementById('gameTag'),
    toolX: document.getElementById('toolX'),
    toolSkull: document.getElementById('toolSkull'),
    newBtn: document.getElementById('newBtn'),
    hintRevealBtn: document.getElementById('hintRevealBtn'),
    hintExplainBtn: document.getElementById('hintExplainBtn'),
    hintDemonBtn: document.getElementById('hintDemonBtn'),
    hintRevealCount: document.getElementById('hintRevealCount'),
    hintExplainCount: document.getElementById('hintExplainCount'),
    hintDemonCount: document.getElementById('hintDemonCount'),
    undoCount: document.getElementById('undoCount'),
    undoBtn: document.getElementById('undoBtn'),
    scoresBtn: document.getElementById('scoresBtn'),
    resetBtn: document.getElementById('resetBtn'),
    helpBtn: document.getElementById('helpBtn'),
    soundBtn: document.getElementById('soundBtn'),
    overlay: document.getElementById('overlay'),
    toast: document.getElementById('toast'),
    fx: document.getElementById('fx'),
  };

  const state = {
    n: 5,
    difficulty: 'easy',
    region: null,
    solution: null,
    marks: [],          // 0 = empty, 1 = tombstone, 2 = skull, 3 = wrong skull (orange X)
    skullShift: 0,      // rotates the skull photos from puzzle to puzzle
    hintSkull: new Set(), // skulls placed by a hint: show the mask hint skull
    hinted: new Set(),  // indices marked by the hint button
    lives: MAX_LIVES,
    mistakes: 0,        // wrong skulls this level
    usedHints: 0,       // hints and undos used this level
    status: 'loading',  // loading | playing | won | lost
    elapsed: 0,
    startAt: 0,
    paused: false,
    timerId: null,
    tool: 'x',
    generating: false,
    drag: null,
    stroke: null,       // active X drag stroke; one undo step per stroke
    undo: [],           // snapshots for Undo
    hints: { reveal: START_HINTS, explain: START_HINTS, demon: START_HINTS, undo: START_HINTS, undoWins: 0 }, // one tally per hint type, saved on the device
    lastTap: null,      // last single tap that put a tombstone: for double-tap skulls
    demon: null,        // active fire demon run
    volume: DEFAULT_VOLUME,
    lastVolume: DEFAULT_VOLUME,
  };

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------- Sound effects (synthesized with Web Audio, no files) ---------- */

  let audioCtx = null;
  let audioMaster = null;
  let audioBoost = null;
  let lastMarkSound = 0;
  let memoryVolume = DEFAULT_VOLUME;
  let errorAudio = null;

  function clampVolume(v) {
    if (!isFinite(v)) return DEFAULT_VOLUME;
    return Math.max(0, Math.min(1, Math.round(v * 100) / 100));
  }

  function loadVolume() {
    try {
      const raw = window.localStorage.getItem(VOLUME_KEY);
      if (raw !== null && raw !== '' && isFinite(Number(raw))) memoryVolume = clampVolume(Number(raw));
    } catch (err) {}
    return memoryVolume;
  }

  // Push the master volume to all sounds: Web Audio, error buzzes and MYEH.
  function applyVolume() {
    if (audioMaster) audioMaster.gain.value = state.volume;
    if (errorAudio) errorAudio.volume = state.volume;
    if (eggAudio) eggAudio.volume = state.volume;
    if (el.soundBtn) {
      el.soundBtn.classList.toggle('muted', state.volume <= 0);
      el.soundBtn.setAttribute('aria-label', state.volume <= 0 ? 'Sound is muted. Open volume' : 'Sound and volume');
    }
  }

  function setVolume(v) {
    v = clampVolume(v);
    if (v > 0) state.lastVolume = v;
    state.volume = v;
    memoryVolume = v;
    try { window.localStorage.setItem(VOLUME_KEY, String(v)); } catch (err) {}
    applyVolume();
  }

  function getAudio() {
    try {
      if (!audioCtx) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        audioCtx = new Ctor();
        audioMaster = audioCtx.createGain();
        audioMaster.gain.value = state.volume;
        audioMaster.connect(audioCtx.destination);
        // Synth chain: gain boost -> soft limiter -> master volume.
        audioBoost = audioCtx.createGain();
        audioBoost.gain.value = SYNTH_BOOST;
        const limiter = audioCtx.createWaveShaper();
        const curve = new Float32Array(2049);
        for (let i = 0; i < curve.length; i++) {
          const x = (i / (curve.length - 1)) * 2 - 1;
          const a = Math.abs(x);
          const y = a <= 0.8 ? a : 0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2);
          curve[i] = x < 0 ? -y : y;
        }
        limiter.curve = curve;
        audioBoost.connect(limiter);
        limiter.connect(audioMaster);
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      if (audioMaster && audioMaster.gain.value !== state.volume) audioMaster.gain.value = state.volume;
      return audioCtx;
    } catch (err) {
      return null;
    }
  }

  function audioOut(ctx) {
    return audioBoost || ctx.destination;
  }

  function playTone(ctx, o) {
    const t0 = ctx.currentTime + (o.delay || 0);
    const dur = o.dur || 0.1;
    const vol = o.gain == null ? 0.12 : o.gain;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.freq, t0);
    if (o.toFreq) osc.frequency.exponentialRampToValueAtTime(o.toFreq, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (o.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (o.lowpass) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(o.lowpass, t0);
      osc.connect(lp);
      lp.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(audioOut(ctx));
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function playNoise(ctx, o) {
    const t0 = ctx.currentTime + (o.delay || 0);
    const dur = o.dur || 0.05;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = o.filter || 'bandpass';
    filter.frequency.setValueAtTime(o.freq || 1500, t0);
    if (o.toFreq) filter.frequency.exponentialRampToValueAtTime(o.toFreq, t0 + dur);
    filter.Q.setValueAtTime(o.q || 1.2, t0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(o.gain == null ? 0.18 : o.gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(audioOut(ctx));
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  // Small pop for menus, tools and buttons.
  function sfxClick() {
    const ctx = getAudio();
    if (!ctx) return;
    playTone(ctx, { freq: 720, toFreq: 460, type: 'sine', dur: 0.07, gain: 0.15 });
    playNoise(ctx, { freq: 2200, q: 1.5, dur: 0.025, gain: 0.09 });
  }

  // Plot/tick sound for putting an X on a cell. Same for any cell.
  function sfxMark() {
    const now = performance.now();
    if (now - lastMarkSound < 22) return;
    lastMarkSound = now;
    const ctx = getAudio();
    if (!ctx) return;
    playNoise(ctx, { freq: 1300, q: 1.8, dur: 0.035, gain: 0.3 });
    playTone(ctx, { freq: 240, toFreq: 170, type: 'triangle', dur: 0.055, gain: 0.14 });
  }

  // Bright chime for a correct skull.
  function sfxSkull() {
    const ctx = getAudio();
    if (!ctx) return;
    playTone(ctx, { freq: 880, dur: 0.16, gain: 0.14 });
    playTone(ctx, { freq: 1318.5, delay: 0.07, dur: 0.24, gain: 0.12 });
    playTone(ctx, { freq: 1760, delay: 0.12, dur: 0.22, gain: 0.06 });
  }

  // One horn-like buzz burst for the wrong-answer buzzer.
  // A rough, honking tone: overdriven mixed waves, a nasal filter peak,
  // a quick flutter and a slight fall in pitch.
  function buzz(ctx, delay, dur, f0, f1) {
    const t0 = ctx.currentTime + delay;
    const mix = ctx.createGain();
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = i / 127.5 - 1;
      curve[i] = Math.tanh(x * 2.6);
    }
    shaper.curve = curve;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1800, t0);
    lp.Q.setValueAtTime(1.4, t0);
    const honk = ctx.createBiquadFilter();
    honk.type = 'peaking';
    honk.frequency.setValueAtTime(820, t0);
    honk.Q.setValueAtTime(1.4, t0);
    honk.gain.setValueAtTime(10, t0);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.exponentialRampToValueAtTime(0.22, t0 + 0.018);
    out.gain.setValueAtTime(0.22, Math.max(t0 + 0.03, t0 + dur - 0.07));
    out.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const trem = ctx.createGain();
    trem.gain.setValueAtTime(0.82, t0);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sawtooth';
    lfo.frequency.setValueAtTime(40, t0);
    lfoGain.gain.setValueAtTime(0.26, t0);
    lfo.connect(lfoGain);
    lfoGain.connect(trem.gain);
    lfo.start(t0);
    lfo.stop(t0 + dur + 0.06);
    mix.connect(shaper);
    shaper.connect(lp);
    lp.connect(honk);
    honk.connect(out);
    out.connect(trem);
    trem.connect(audioOut(ctx));
    const voices = [
      { type: 'sawtooth', mul: 1, detune: 0, gain: 0.5 },
      { type: 'square', mul: 0.5, detune: 5, gain: 0.3 },
      { type: 'sawtooth', mul: 2, detune: -7, gain: 0.14 },
    ];
    for (let i = 0; i < voices.length; i++) {
      const v = voices[i];
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = v.type;
      osc.detune.setValueAtTime(v.detune, t0);
      osc.frequency.setValueAtTime(f0 * v.mul, t0);
      osc.frequency.exponentialRampToValueAtTime(f1 * v.mul, t0 + dur * 0.92);
      g.gain.setValueAtTime(v.gain, t0);
      osc.connect(g);
      g.connect(mix);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    }
  }

  // Synthetic fallback buzzer, Family Fortunes style: "irrr-urrrrr".
  function sfxWrongSynth() {
    const ctx = getAudio();
    if (!ctx) return;
    buzz(ctx, 0, 0.24, 300, 255);
    buzz(ctx, 0.29, 0.5, 215, 150);
  }

  // Error sound: the processed buzz file (demo 1).
  // If the file cannot play, use the synthetic buzzer.
  function getErrorAudio() {
    if (!errorAudio) {
      errorAudio = new Audio(ERROR_FILE);
      errorAudio.preload = 'auto';
      errorAudio.volume = state.volume;
    }
    return errorAudio;
  }

  function sfxWrong() {
    if (state.volume <= 0) return;
    try {
      const a = getErrorAudio();
      a.volume = state.volume;
      a.currentTime = 0;
      const p = a.play();
      if (p && p.catch) p.catch(function () { sfxWrongSynth(); });
      return;
    } catch (err) {
      sfxWrongSynth();
    }
  }

  // Fire whoosh and low growl for the fire demon.
  function sfxDemon() {
    const ctx = getAudio();
    if (!ctx) return;
    playNoise(ctx, { freq: 950, toFreq: 280, q: 0.8, dur: 0.24, gain: 0.24 });
    playTone(ctx, { freq: 115, toFreq: 62, type: 'sawtooth', dur: 0.2, gain: 0.15, attack: 0.01, lowpass: 600 });
  }

  // Soft down-pop for Undo.
  function sfxUndo() {
    const ctx = getAudio();
    if (!ctx) return;
    playTone(ctx, { freq: 470, toFreq: 270, type: 'triangle', dur: 0.09, gain: 0.15 });
  }

  function sfxWin() {
    const ctx = getAudio();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      playTone(ctx, { freq: notes[i], type: 'triangle', dur: 0.32, gain: 0.12, delay: i * 0.11 });
      playTone(ctx, { freq: notes[i] * 2, type: 'sine', dur: 0.25, gain: 0.05, delay: i * 0.11 });
    }
    playTone(ctx, { freq: 1046.5, dur: 0.6, gain: 0.1, delay: 0.44 });
    playTone(ctx, { freq: 1318.5, dur: 0.6, gain: 0.08, delay: 0.44 });
  }

  function sfxLose() {
    const ctx = getAudio();
    if (!ctx) return;
    const notes = [392, 311.13, 246.94, 174.61];
    for (let i = 0; i < notes.length; i++) {
      playTone(ctx, { freq: notes[i], type: 'triangle', dur: 0.32, gain: 0.12, delay: i * 0.16 });
    }
  }

  /* ---------- Overlay panels ---------- */

  let overlayReturn = null; // panel to show again when Help closes

  function showPanel(opts) {
    overlayReturn = null;
    const panel = document.createElement('div');
    panel.className = 'panel' + (opts.variant ? ' ' + opts.variant : '');
    let html = '';
    if (opts.icon) html += '<div class="panel-icon">' + opts.icon + '</div>';
    html += '<h2 class="panel-title">' + escapeHtml(opts.title) + '</h2>';
    if (opts.body) html += opts.body;
    if (opts.text) html += '<p class="panel-text">' + escapeHtml(opts.text) + '</p>';
    if (opts.stats) {
      html += '<div class="stats">';
      for (let i = 0; i < opts.stats.length; i++) {
        const s = opts.stats[i];
        html += '<div class="stat"><div class="stat-value">' + escapeHtml(String(s.value)) +
          '</div><div class="stat-label">' + escapeHtml(s.label) + '</div></div>';
      }
      html += '</div>';
    }
    html += '<div class="panel-actions"></div>';
    panel.innerHTML = html;

    const actionsEl = panel.querySelector('.panel-actions');
    const actions = opts.actions || [];
    for (let i = 0; i < actions.length; i++) {
      const a = actions[i];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn' + (a.primary ? ' btn-primary' : '');
      b.textContent = a.label;
      b.disabled = !!a.disabled;
      b.addEventListener('click', function () { sfxClick(); });
      b.addEventListener('click', a.onClick);
      actionsEl.appendChild(b);
    }

    el.overlay.innerHTML = '';
    el.overlay.appendChild(panel);
    el.overlay.classList.remove('hidden');
    el.overlay.dataset.dismissible = opts.dismissible ? '1' : '0';
    pauseTimer();
  }

  function hideOverlay() {
    overlayReturn = null;
    clearExplainGhost();
    el.overlay.classList.add('hidden');
    el.overlay.innerHTML = '';
    el.overlay.dataset.dismissible = '0';
    if (state.status === 'playing' && !document.hidden) resumeTimer();
  }

  let toastTimer = 0;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, 1400);
  }

  function helpTimingTable() {
    const cols = ['hard', 'medium', 'easy'];
    let html = '<div class="help-table"><div class="ht-row ht-head"><span>Size</span><span>Hard</span><span>Medium</span><span>Easy</span></div>';
    for (let i = 0; i < SIZES.length; i++) {
      const n = SIZES[i];
      html += '<div class="ht-row"><span>' + n + '×' + n + '</span>';
      for (let k = 0; k < cols.length; k++) {
        const t = timeLimits(cols[k], n);
        html += '<span>' + formatTime(t[0] * 1000) + ' / ' + formatTime(t[1] * 1000) + ' / ' + formatTime(t[2] * 1000) + '</span>';
      }
      html += '</div>';
    }
    return html + '</div>';
  }

  function showHelp() {
    clearExplainGhost();
    const prevPanel = el.overlay.querySelector('.panel');
    const prevDismissible = el.overlay.dataset.dismissible === '1';
    const html =
      '<div class="help-head">Rules</div>' +
      '<ul class="help-list">' +
      '<li>Put one skull in every row and column.</li>' +
      '<li>Put one skull in every colored region.</li>' +
      '<li>Skulls cannot touch, not even diagonally.</li>' +
      '<li>A wrong skull costs one candle. You have three.</li>' +
      '</ul>' +
      '<div class="help-head">Controls</div>' +
      '<ul class="help-list">' +
      '<li>Tap a cell to put a grey tombstone on it: no skull here.</li>' +
      '<li>Tap a tombstone again to clear it.</li>' +
      '<li>Double-tap a cell to put a skull on it. On a computer, double-click.</li>' +
      '<li>You can also pick the skull tool to place skulls with one tap.</li>' +
      '<li>Drag to place many tombstones.</li>' +
      '<li>Right-click on a computer to clear a cell.</li>' +
      '<li>Tap a skull or orange X to clear it.</li>' +
      '<li>The Undo button in the hint row takes back your last move. It costs 1 undo hint.</li>' +
      '<li>Wrong skulls cannot be undone. Candles never come back.</li>' +
      '<li>Tap the speaker button to change the volume or mute all sounds.</li>' +
      '</ul>' +
      '<div class="help-head">Hints</div>' +
      '<ul class="help-list">' +
      '<li>There are four hint buttons: Fire Demon, Explain, Reveal and Undo. You start with 3 of each.</li>' +
      '<li>A win gives hints in this order: 1 hint = Fire Demon. 2 hints = Fire Demon and Explain. 3 hints = Fire Demon, Explain and Reveal.</li>' +
      '<li>A win starts with 3 hints. Lose 1 hint for each 30 seconds started over the first time limit, and 1 hint for each wrong skull. The lowest is 0.</li>' +
      '<li>Every 3 solved puzzles give 1 more undo hint.</li>' +
      '<li>Reveal puts one correct skull on the board.</li>' +
      '<li>Explain gives you a cell and the rule reason: a forced cell, or why a cell cannot hold a skull. Every hint is checked against the puzzle. It skips cells you already marked, and it is free if there is nothing to explain.</li>' +
      '<li>Fire Demon checks random squares: 2 on a 5×5, 3 on a 6×6, 4 on a 7×7, 5 on an 8×8, 6 on a 9×9. He stops when he finds a skull.</li>' +
      '</ul>' +
      '<div class="help-head">Scoring</div>' +
      '<ul class="help-list">' +
      '<li>Each solved puzzle gives a score. Base score: Easy 600, Medium 800, Hard 1000.</li>' +
      '<li>Time: lose 10 points for each second over the first time limit, up to 600 points.</li>' +
      '<li>Wrong skull: lose 100 points each. Each hint or undo used: lose 100 points each.</li>' +
      '<li>A solved puzzle always gives at least 100 points. Scores add up in your total score. Each difficulty and size keeps its best score and best time.</li>' +
      '<li>The clock stops while a panel is open or the app is in the background.</li>' +
      '</ul>' +
      '<div class="help-head">Time limits: 3 / 2 / 1 hints</div>' +
      helpTimingTable() +
      '<p class="help-note">Each cell shows the limit for 3, 2 and 1 hints. After the last limit a win gives 0 hints. Each extra row adds 10 seconds.</p>';
    showPanel({
      icon: ICON_TRIBAL,
      title: 'How to Play',
      body: html,
      actions: [{ label: 'Got It', primary: true, onClick: closeHelp }],
      variant: 'help',
      dismissible: !prevPanel || prevDismissible,
    });
    // Coming from another panel: Got It goes back to that panel.
    if (prevPanel) overlayReturn = { node: prevPanel, dismissible: prevDismissible };
  }

  function closeHelp() {
    if (!overlayReturn) {
      hideOverlay();
      return;
    }
    const back = overlayReturn;
    overlayReturn = null;
    el.overlay.innerHTML = '';
    el.overlay.appendChild(back.node);
    el.overlay.classList.remove('hidden');
    el.overlay.dataset.dismissible = back.dismissible ? '1' : '0';
    pauseTimer();
  }

  /* ---------- Timer ---------- */

  function formatTime(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m + ':' + (s < 10 ? '0' + s : String(s));
  }

  function elapsedNow() {
    return state.status === 'playing' && !state.paused ? state.elapsed + (Date.now() - state.startAt) : state.elapsed;
  }

  function updateTimerText() {
    el.timer.textContent = formatTime(elapsedNow());
  }

  function startTimer() {
    if (state.timerId) clearInterval(state.timerId);
    state.paused = false;
    state.startAt = Date.now();
    state.timerId = setInterval(updateTimerText, 250);
    updateTimerText();
  }

  // The clock pauses while a panel is open or the app is in the background.
  function pauseTimer() {
    if (state.status !== 'playing' || state.paused) return;
    state.elapsed += Date.now() - state.startAt;
    state.paused = true;
    updateTimerText();
  }

  function resumeTimer() {
    if (state.status !== 'playing' || !state.paused) return;
    state.paused = false;
    state.startAt = Date.now();
  }

  function stopClock(newStatus) {
    if (state.status === 'playing' && !state.paused) {
      state.elapsed += Date.now() - state.startAt;
    }
    state.paused = false;
    state.status = newStatus;
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    el.timer.textContent = formatTime(state.elapsed);
    updateUndoUI();
  }

  /* ---------- Board rendering ---------- */

  function buildBoard() {
    const n = state.n;
    el.board.innerHTML = '';
    el.board.style.setProperty('--n', String(n));
    const frag = document.createDocumentFragment();
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const reg = state.region[r][c];
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.r = String(r);
        cell.dataset.c = String(c);
        cell.dataset.mark = '0';
        cell.setAttribute('role', 'gridcell');
        cell.setAttribute('aria-label', 'Row ' + (r + 1) + ', column ' + (c + 1));
        cell.style.setProperty('--c', COLORS[reg % COLORS.length]);
        cell.style.setProperty('--tex', 'url(img/tex-' + (reg % 9) + '.jpg)');
        cell.style.setProperty('--tx', (-((c * 41 + r * 23) % 120)) + 'px');
        cell.style.setProperty('--ty', (-((r * 37 + c * 19 + reg * 11) % 120)) + 'px');

        const up = r === 0 || state.region[r - 1][c] === reg ? 0 : 3;
        const down = r === n - 1 || state.region[r + 1][c] === reg ? 0 : 3;
        const left = c === 0 || state.region[r][c - 1] === reg ? 0 : 3;
        const right = c === n - 1 || state.region[r][c + 1] === reg ? 0 : 3;
        cell.style.borderTop = r === 0 ? '0' : (up === 3 ? '3px solid ' + BOUNDARY : '1px solid ' + GRID_LINE);
        cell.style.borderBottom = r === n - 1 ? '0' : (down === 3 ? '3px solid ' + BOUNDARY : '1px solid ' + GRID_LINE);
        cell.style.borderLeft = c === 0 ? '0' : (left === 3 ? '3px solid ' + BOUNDARY : '1px solid ' + GRID_LINE);
        cell.style.borderRight = c === n - 1 ? '0' : (right === 3 ? '3px solid ' + BOUNDARY : '1px solid ' + GRID_LINE);

        frag.appendChild(cell);
      }
    }
    el.board.appendChild(frag);
  }

  function renderCell(i) {
    const cell = el.board.children[i];
    if (!cell) return;
    const m = state.marks[i];
    cell.dataset.mark = String(m);
    cell.classList.toggle('hint', state.hinted.has(i));
    if (m === 0) {
      cell.innerHTML = '';
    } else if (m === 2) {
      const r = Math.floor(i / state.n);
      const c = i % state.n;
      const src = state.hintSkull.has(i)
        ? HINT_SKULL_IMG
        : SKULL_IMAGES[(state.region[r][c] + state.skullShift) % SKULL_IMAGES.length];
      cell.innerHTML = '<div class="mark mark-skull"><img class="skull-img" src="' + src +
        '" alt="" draggable="false"></div>';
    } else if (m === 3) {
      cell.innerHTML = '<div class="mark">' + X_SVG + '</div>';
    } else {
      cell.innerHTML = '<div class="mark">' + TOMB_SVG + '</div>';
    }
    cell.classList.remove('pop');
    if (m === 2) {
      // restart the pop animation
      void cell.offsetWidth;
      cell.classList.add('pop');
    }
  }

  function renderLives() {
    el.lives.innerHTML = '';
    for (let i = 0; i < MAX_LIVES; i++) {
      const span = document.createElement('span');
      span.className = 'candle' + (i < state.lives ? '' : ' lost');
      span.style.setProperty('--i', String(i));
      span.innerHTML = CANDLE_SVG;
      el.lives.appendChild(span);
    }
    el.lives.setAttribute('aria-label', state.lives + ' of ' + MAX_LIVES + ' candles left');
  }

  function updateGameTag() {
    if (!el.gameTag) return;
    const d = DIFFS[state.difficulty] || DIFFS.easy;
    el.gameTag.textContent = d.name + ' \u00b7 ' + state.n + '×' + state.n;
  }

  function updateToolUI() {
    const isX = state.tool === 'x';
    el.toolX.classList.toggle('active', isX);
    el.toolSkull.classList.toggle('active', !isX);
    el.toolX.setAttribute('aria-pressed', isX ? 'true' : 'false');
    el.toolSkull.setAttribute('aria-pressed', isX ? 'false' : 'true');
  }

  /* ---------- Game actions ---------- */

  function placedCount() {
    let count = 0;
    for (let i = 0; i < state.marks.length; i++) {
      if (state.marks[i] === 2) count++;
    }
    return count;
  }

  /* ---------- Undo and hint stock ---------- */

  let memoryHints = null;

  function defaultHints() {
    return { reveal: START_HINTS, explain: START_HINTS, demon: START_HINTS, undo: START_HINTS, undoWins: 0 };
  }

  function loadHints() {
    const out = defaultHints();
    try {
      const raw = window.localStorage.getItem(HINTS_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && typeof d === 'object') {
          for (let k = 0; k < HINT_TYPES.length; k++) {
            const t = HINT_TYPES[k];
            if (d[t] !== undefined && d[t] !== null && d[t] !== '' && isFinite(Number(d[t]))) {
              out[t] = Math.max(0, Math.floor(Number(d[t])));
            }
          }
          if (d.undoWins !== undefined && d.undoWins !== null && d.undoWins !== '' && isFinite(Number(d.undoWins))) {
            out.undoWins = Math.max(0, Math.min(UNDO_WINS_FOR_HINT - 1, Math.floor(Number(d.undoWins))));
          }
        }
      }
    } catch (err) {}
    memoryHints = out;
    return out;
  }

  function saveHints(h) {
    memoryHints = { reveal: h.reveal, explain: h.explain, demon: h.demon, undo: h.undo, undoWins: h.undoWins || 0 };
    try { window.localStorage.setItem(HINTS_KEY, JSON.stringify(memoryHints)); } catch (err) {}
  }

  // Time limits in seconds for 3, 2 and 1 hints. After the third limit a win gives 0 hints.
  function timeLimits(diff, n) {
    const d = DIFFS[diff] || DIFFS.easy;
    const first = 30 + (n - 5) * 10 + d.shift;
    return [first, first + 30, first + 60];
  }

  function hintRewardByTime(diff, n, secs) {
    const t = timeLimits(diff, n);
    if (secs < t[0]) return 3;
    if (secs < t[1]) return 2;
    if (secs < t[2]) return 1;
    return 0;
  }

  function loadScores() {
    const out = { total: 0, best: {} };
    try {
      const raw = window.localStorage.getItem(SCORES_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && typeof d === 'object') {
          if (isFinite(Number(d.total))) out.total = Math.max(0, Math.floor(Number(d.total)));
          if (d.best && typeof d.best === 'object') {
            for (let k = 0; k < DIFF_KEYS.length; k++) {
              for (let s = 0; s < SIZES.length; s++) {
                const key = DIFF_KEYS[k] + '-' + SIZES[s];
                const e = d.best[key];
                if (e && typeof e === 'object' && isFinite(Number(e.score)) && isFinite(Number(e.time))) {
                  out.best[key] = { score: Math.max(0, Math.floor(Number(e.score))), time: Math.max(0, Number(e.time)) };
                }
              }
            }
          }
        }
      }
    } catch (err) {}
    return out;
  }

  function saveScores(s) {
    try { window.localStorage.setItem(SCORES_KEY, JSON.stringify(s)); } catch (err) {}
  }

  function recordScore(diff, n, score, elapsedMs) {
    const s = loadScores();
    s.total += score;
    const key = diff + '-' + n;
    const prev = s.best[key];
    let newBest = false;
    if (!prev) {
      s.best[key] = { score: score, time: elapsedMs };
      newBest = true;
    } else {
      if (score > prev.score) { prev.score = score; newBest = true; }
      if (elapsedMs < prev.time) prev.time = elapsedMs;
    }
    saveScores(s);
    return newBest;
  }

  function updateHintUI() {
    el.hintRevealCount.textContent = String(state.hints.reveal);
    el.hintExplainCount.textContent = String(state.hints.explain);
    el.hintDemonCount.textContent = String(state.hints.demon);
    el.undoCount.textContent = String(state.hints.undo);
  }

  function updateUndoUI() {
    el.undoBtn.disabled = state.undo.length === 0 || !!state.demon || state.status !== 'playing';
    if (el.resetBtn) el.resetBtn.disabled = state.status === 'won';
  }

  function clearExplainHighlight() {
    const marked = el.board.querySelectorAll('.explain-a, .explain-b');
    for (let i = 0; i < marked.length; i++) {
      const cell = marked[i];
      cell.classList.remove('explain-a', 'explain-b');
      if (cell.querySelector('.explain-ghost')) {
        renderCell(Number(cell.dataset.r) * state.n + Number(cell.dataset.c));
      }
    }
  }

  // Remove the gold preview skull shown by Explain on a forced square.
  function clearExplainGhost() {
    const ghosts = el.board.querySelectorAll('.explain-ghost');
    for (let k = 0; k < ghosts.length; k++) {
      const cell = ghosts[k].closest ? ghosts[k].closest('.cell') : null;
      if (cell) renderCell(Number(cell.dataset.r) * state.n + Number(cell.dataset.c));
    }
  }

  function renderAllCells() {
    for (let i = 0; i < state.marks.length; i++) renderCell(i);
  }

  function pushUndo() {
    state.undo.push({ marks: state.marks.slice(), hinted: new Set(state.hinted), hintSkull: new Set(state.hintSkull) });
    if (state.undo.length > 300) state.undo.shift();
    updateUndoUI();
  }

  // Undo costs 1 undo hint. A wrong skull stays on the board and candles never come back.
  function undoMove() {
    if (state.demon || state.generating) return;
    state.lastTap = null;
    if (state.status !== 'playing' || state.undo.length === 0) {
      sfxClick();
      return;
    }
    if (state.hints.undo < 1) {
      sfxWrong();
      toast('No undo hints left. Clear 3 puzzles to earn one.');
      return;
    }
    state.hints.undo--;
    state.usedHints++;
    saveHints(state.hints);
    updateHintUI();
    const snap = state.undo.pop();
    const next = snap.marks.slice();
    const hinted = new Set(snap.hinted);
    const hintSkull = new Set(snap.hintSkull);
    for (let i = 0; i < next.length; i++) {
      if (state.marks[i] === 3) {
        next[i] = 3;      // a wrong skull stays on the board
        hinted.delete(i);
        hintSkull.delete(i);
      } else if (next[i] === 3) {
        next[i] = 0;      // undo never brings back a wrong skull
      }
    }
    state.marks = next;
    state.hinted = hinted;
    state.hintSkull = hintSkull;
    state.drag = null;
    state.stroke = null;
    clearExplainHighlight();
    renderAllCells();
    updateUndoUI();
    sfxUndo();
  }

  function paintX(r, c) {
    if (state.status !== 'playing' || state.demon) return;
    const i = r * state.n + c;
    if (state.marks[i] !== 0) return;
    if (!state.stroke || !state.stroke.pushed) {
      pushUndo();
      if (state.stroke) state.stroke.pushed = true;
    }
    state.marks[i] = 1;
    renderCell(i);
    sfxMark();
  }

  function clearCell(r, c) {
    if (state.status !== 'playing' || state.demon) return;
    state.lastTap = null;
    const i = r * state.n + c;
    if (state.marks[i] === 0) return;
    if (state.marks[i] !== 3) pushUndo(); // clearing an orange X is not an undo step
    state.marks[i] = 0;
    state.hinted.delete(i);
    state.hintSkull.delete(i);
    renderCell(i);
    sfxClick();
  }

  function placeSkull(r, c) {
    if (state.status !== 'playing' || state.demon) return;
    state.lastTap = null;
    const i = r * state.n + c;
    const m = state.marks[i];

    // Tapping an existing skull or an orange X clears it.
    if (m === 2 || m === 3) {
      clearCell(r, c);
      return;
    }

    if (state.solution[r] === c) {
      pushUndo();
      clearExplainHighlight();
      state.marks[i] = 2;
      state.hinted.delete(i);
      state.hintSkull.delete(i);
      renderCell(i);
      sfxSkull();
      if (placedCount() === state.n) win();
      return;
    }

    // Wrong skull: cost one candle and show an orange X. Skull errors can never be undone.
    clearExplainHighlight();
    state.marks[i] = 3;
    state.hinted.delete(i);
    state.hintSkull.delete(i);
    state.lives = Math.max(0, state.lives - 1);
    state.mistakes++;
    renderLives();
    renderCell(i);
    sfxWrong();
    const cell = el.board.children[i];
    cell.classList.remove('shake');
    void cell.offsetWidth;
    cell.classList.add('shake');
    setTimeout(function () { cell.classList.remove('shake'); }, 460);
    if (state.lives === 0) lose();
  }

  /* ---------- Hints: reveal a skull, explain, fire demon ---------- */

  function pickOne(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function emptyCells() {
    const list = [];
    for (let i = 0; i < state.marks.length; i++) if (state.marks[i] === 0) list.push(i);
    return list;
  }

  function emptySkullCells() {
    const list = [];
    for (let r = 0; r < state.n; r++) {
      for (let c = 0; c < state.n; c++) {
        const i = r * state.n + c;
        if (state.marks[i] === 0 && state.solution[r] === c) list.push(i);
      }
    }
    return list;
  }

  // Hint buttons on the main screen: reveal, explain, fire demon. Each costs 1 hint.
  function useHint(act) {
    if (state.status !== 'playing' || state.generating || state.demon) return;
    state.lastTap = null;
    sfxClick();
    if (act === 'explain') {
      explainHint();
      return;
    }
    if (state.hints[act] < 1) {
      sfxWrong();
      toast('No ' + HINT_NAMES[act].toLowerCase() + ' hints left. Clear a puzzle to earn more.');
      return;
    }
    if (act === 'reveal') {
      if (emptySkullCells().length === 0) {
        toast('All skulls are already on the board.');
        return;
      }
      state.hints.reveal--;
      state.usedHints++;
      saveHints(state.hints);
      updateHintUI();
      revealSkull();
      return;
    }
    if (act === 'demon') {
      if (emptyCells().length === 0) {
        toast('The board is full.');
        return;
      }
      state.hints.demon--;
      state.usedHints++;
      saveHints(state.hints);
      updateHintUI();
      startDemon();
    }
  }

  function revealSkull() {
    if (state.status !== 'playing') return;
    const list = emptySkullCells();
    if (!list.length) return;
    clearExplainHighlight();
    const i = pickOne(list);
    state.marks[i] = 2;
    state.hinted.delete(i);
    state.hintSkull.add(i);
    renderCell(i);
    const cell = el.board.children[i];
    cell.classList.remove('pop');
    void cell.offsetWidth;
    cell.classList.add('pop');
    sfxSkull();
    if (placedCount() === state.n) win();
  }

  /* ---------- Explain hints: cell + rule reason ---------- */

  function cellLabel(i) {
    const n = state.n;
    return 'row ' + (Math.floor(i / n) + 1) + ', column ' + (i % n + 1);
  }

  function witnessText(w) {
    if (!w) return 'the puzzle would have no solution';
    if (w.type === 'row') return 'row ' + (w.idx + 1) + ' would have no place for a skull';
    if (w.type === 'col') return 'column ' + (w.idx + 1) + ' would have no place for a skull';
    return 'one color region would have no place for a skull';
  }

  function witnessBadText(w) {
    if (!w) return 'the puzzle with no solution';
    if (w.type === 'row') return 'row ' + (w.idx + 1) + ' with no place for a skull';
    if (w.type === 'col') return 'column ' + (w.idx + 1) + ' with no place for a skull';
    return 'one color region with no place for a skull';
  }

  function explainText(h) {
    const cell = cellLabel(h.cell);
    if (h.reason === 'wrongmark') {
      return 'You marked ' + cell + ' as no skull. That is wrong: ' + cell + ' must hold a skull. Without a skull there, ' +
        witnessText(h.witness) + '. Clear that mark and put a skull there.';
    }
    if (h.kind === 'must') {
      if (h.reason === 'unit') {
        const u = h.unit;
        if (u.type === 'row') {
          return 'Row ' + (u.idx + 1) + ' still needs a skull. Every other cell in row ' + (u.idx + 1) +
            ' is blocked: its column or color has a skull, it touches a skull, or you marked it no skull. So ' + cell + ' must be a skull.';
        }
        if (u.type === 'col') {
          return 'Column ' + (u.idx + 1) + ' still needs a skull. Every other cell in column ' + (u.idx + 1) +
            ' is blocked: its row or color has a skull, it touches a skull, or you marked it no skull. So ' + cell + ' must be a skull.';
        }
        let size = 0;
        for (let rr = 0; rr < state.n; rr++) {
          for (let cc = 0; cc < state.n; cc++) if (state.region[rr][cc] === u.idx) size++;
        }
        if (size === 1) return 'This color has only one cell: ' + cell + '. So it must hold a skull.';
        return 'This color still needs a skull. Every other cell in this color is blocked: its row or column has a skull, it touches a skull, or you marked it no skull. So ' + cell + ' must be a skull.';
      }
      if (h.witness) {
        return 'A skull must go at ' + cell + '. Without a skull there, ' + witnessText(h.witness) + '. So put a skull at ' + cell + '.';
      }
      const rowNo = Math.floor(h.cell / state.n) + 1;
      return 'Row ' + rowNo + ' still needs a skull. Of all the cells in row ' + rowNo + ', only ' + cell +
        ' lets the whole puzzle be solved. So ' + cell + ' must be a skull.';
    }
    const refRow = (h.ref !== undefined && h.ref !== null) ? Math.floor(h.ref / state.n) + 1 : 0;
    const refCol = (h.ref !== undefined && h.ref !== null) ? (h.ref % state.n) + 1 : 0;
    if (h.reason === 'row') return 'Row ' + refRow + ' already has its skull at column ' + refCol + '. So ' + cell + ' cannot be a skull.';
    if (h.reason === 'col') return 'Column ' + refCol + ' already has its skull at row ' + refRow + '. So ' + cell + ' cannot be a skull.';
    if (h.reason === 'region') return 'This color already has its skull at ' + cellLabel(h.ref) + '. So ' + cell + ' cannot be a skull.';
    if (h.reason === 'touch') {
      return 'Row ' + (Math.floor(h.cell / state.n) + 1) + ', column ' + ((h.cell % state.n) + 1) + ' touches the skull at ' + cellLabel(h.ref) +
        '. Skulls cannot touch, even diagonally. So ' + cell + ' cannot be a skull.';
    }
    if (h.witness) return 'A skull at ' + cell + ' would leave ' + witnessBadText(h.witness) + '. So ' + cell + ' cannot be a skull.';
    return 'A skull at ' + cell + ' would leave the puzzle with no solution. So ' + cell + ' cannot be a skull.';
  }

  // Every hint comes from the puzzle rules (puzzle.js findHint). It is charged only when it gives a reason.
  function explainHint() {
    if (state.status !== 'playing' || state.demon) return;
    const hint = globalThis.SkulldokuPuzzle.findHint(state.n, state.region, state.solution, state.marks);
    if (!hint) {
      sfxClick();
      return;
    }
    if (state.hints.explain < 1) {
      sfxWrong();
      toast('No explain hints left. Clear a puzzle to earn more.');
      return;
    }
    state.hints.explain--;
    state.usedHints++;
    saveHints(state.hints);
    updateHintUI();
    clearExplainHighlight();
    const target = hint.cell;
    const cell = el.board.children[target];
    cell.classList.add('explain-a');
    if (hint.kind === 'must' && (state.marks[target] === 0 || state.marks[target] === 1)) {
      cell.innerHTML = '<div class="mark mark-skull explain-ghost"><img class="skull-img" src="' +
        HINT_SKULL_IMG + '" alt="" draggable="false"></div>';
    }
    if (hint.ref !== undefined && hint.ref !== null) {
      const refCell = el.board.children[hint.ref];
      if (refCell) refCell.classList.add('explain-b');
    }
    showPanel({
      title: 'Explain',
      body: '<p class="panel-text">' + escapeHtml(explainText(hint)) + '</p>',
      variant: 'explain',
      actions: [{ label: 'Fine', primary: true, onClick: hideOverlay }],
      dismissible: true,
    });
  }

  // Fire demon checks 2 squares on 5×5, 3 on 6×6, 4 on 7×7, 5 on 8×8, 6 on 9×9.
  function demonCount(n) {
    return Math.max(2, n - 3);
  }

  function startDemon() {
    if (state.status !== 'playing' || state.demon) return;
    if (emptyCells().length === 0) return;
    state.lastTap = null;
    clearExplainHighlight();
    state.drag = null;
    state.demon = { left: demonCount(state.n), used: 0 };
    updateUndoUI();
    sfxDemon();
    setTimeout(demonStep, 280);
  }

  function demonStep() {
    const d = state.demon;
    if (!d || state.status !== 'playing') { endDemon(); return; }
    if (d.used >= d.left) { endDemon(); return; }
    const cells = emptyCells();
    if (!cells.length) { endDemon(); return; }
    const i = pickOne(cells);
    const cell = el.board.children[i];
    d.used++;
    cell.innerHTML = '<div class="mark demon-mark"><img class="demon-img" src="' + DEMON_IMG + '" alt="" draggable="false"></div>';
    cell.classList.remove('demon-visit');
    void cell.offsetWidth;
    cell.classList.add('demon-visit');
    sfxDemon();
    setTimeout(function () { demonResolve(i); }, 470);
  }

  function demonResolve(i) {
    const d = state.demon;
    if (!d || state.status !== 'playing') { endDemon(); return; }
    const n = state.n;
    const r = Math.floor(i / n);
    const c = i % n;
    const cell = el.board.children[i];
    cell.classList.remove('demon-visit');
    if (state.marks[i] !== 0) { setTimeout(demonStep, 80); return; }
    if (state.solution[r] === c) {
      // He found a skull: show it and stop.
      state.marks[i] = 2;
      state.hinted.delete(i);
      state.hintSkull.add(i);
      renderCell(i);
      cell.classList.remove('pop');
      void cell.offsetWidth;
      cell.classList.add('pop');
      sfxSkull();
      endDemon();
      if (placedCount() === n) win();
      return;
    }
    state.marks[i] = 1;
    state.hinted.delete(i);
    renderCell(i);
    sfxMark();
    if (d.used >= d.left) { endDemon(); return; }
    setTimeout(demonStep, 180);
  }

  function endDemon() {
    state.demon = null;
    const visited = el.board.querySelectorAll('.demon-visit');
    for (let k = 0; k < visited.length; k++) visited[k].classList.remove('demon-visit');
    const cells = el.board.children;
    for (let i = 0; i < cells.length; i++) {
      if (cells[i].querySelector('.demon-mark')) renderCell(i);
    }
    updateUndoUI();
  }

  function win() {
    stopClock('won');
    sfxWin();
    state.undo = [];
    state.stroke = null;
    state.drag = null;
    const secs = Math.floor(state.elapsed / 1000);
    const diff = state.difficulty;
    const limits = timeLimits(diff, state.n);
    const reward = Math.max(0, hintRewardByTime(diff, state.n, secs) - state.mistakes);
    const earned = REWARD_ORDER.slice(0, reward);
    for (let i = 0; i < earned.length; i++) state.hints[earned[i]]++;
    state.hints.undoWins = (state.hints.undoWins || 0) + 1;
    let undoGained = false;
    if (state.hints.undoWins >= UNDO_WINS_FOR_HINT) {
      state.hints.undoWins = 0;
      state.hints.undo++;
      undoGained = true;
    }
    saveHints(state.hints);
    updateHintUI();
    updateUndoUI();
    const timePenalty = Math.min(600, Math.max(0, (secs - limits[0]) * 10));
    const mistakePenalty = state.mistakes * 100;
    const hintPenalty = state.usedHints * 100;
    const raw = DIFFS[diff].base - timePenalty - mistakePenalty - hintPenalty;
    const score = Math.max(100, raw);
    const newBest = recordScore(diff, state.n, score, state.elapsed);
    const hintLine = earned.length
      ? 'Hints earned: ' + earned.map(function (k) { return HINT_NAMES[k]; }).join(' + ') + '.'
      : 'Hints earned: none.';
    const moreWins = UNDO_WINS_FOR_HINT - state.hints.undoWins;
    const undoLine = undoGained
      ? 'Undo hint earned: +1.'
      : 'Next undo hint: ' + moreWins + ' more win' + (moreWins === 1 ? '' : 's') + '.';
    const breakdown = 'Score: ' + DIFFS[diff].base + ' base' +
      (timePenalty ? ' \u2212 ' + timePenalty + ' time' : '') +
      (mistakePenalty ? ' \u2212 ' + mistakePenalty + ' mistakes' : '') +
      (hintPenalty ? ' \u2212 ' + hintPenalty + ' hints and undos' : '') +
      (raw < 100 ? ' (lowest score is 100)' : '') + '.';
    const text = hintLine + ' ' + undoLine + (newBest ? ' New best score!' : '');
    launchParticles();
    showPanel({
      icon: ICON_GOLD,
      title: 'Graveyard Cleared!',
      variant: 'won',
      body: '<p class="panel-text">' + escapeHtml(text) + '</p>' +
        '<p class="panel-text score-breakdown">' + escapeHtml(breakdown) + '</p>',
      stats: [
        { label: 'Time', value: formatTime(state.elapsed) },
        { label: 'Mistakes', value: String(state.mistakes) },
        { label: 'Score', value: String(score) },
      ],
      actions: [
        { label: 'New Game', primary: true, onClick: openNewGamePanel },
        { label: 'Close', onClick: hideOverlay },
      ],
    });
  }

  function lose() {
    stopClock('lost');
    sfxLose();
    showPanel({
      icon: ICON_TRIBAL,
      title: 'Game Over',
      text: 'The candles are out. The skulls win this round.',
      variant: 'lost',
      actions: [
        { label: 'Try Again', primary: true, onClick: resetRound },
        { label: 'New Game', onClick: openNewGamePanel },
      ],
    });
  }

  function openNewGamePanel() {
    if (state.generating || state.demon) return;
    let diff = DIFFS[state.difficulty] ? state.difficulty : 'easy';
    let size = state.n || 5;
    const active = state.status === 'playing';
    let body = '';
    if (active) body += '<p class="panel-text confirm-text">Start a new game? The current game will end.</p>';
    body += '<div class="pick-head">Difficulty</div><div class="pick-row" id="pickDiff" role="group" aria-label="Difficulty">';
    for (let i = 0; i < DIFF_KEYS.length; i++) {
      const k = DIFF_KEYS[i];
      body += '<button class="pill' + (k === diff ? ' active' : '') + '" type="button" data-diff="' + k + '">' + DIFFS[k].name + '</button>';
    }
    body += '</div><div class="pick-head">Size</div><div class="pick-row" id="pickSize" role="group" aria-label="Board size">';
    for (let j = 0; j < SIZES.length; j++) {
      const n = SIZES[j];
      body += '<button class="pill' + (n === size ? ' active' : '') + '" type="button" data-n="' + n + '">' + n + '×' + n + '</button>';
    }
    body += '</div>';
    showPanel({
      title: 'New Game',
      body: body,
      variant: 'newgame',
      actions: [
        {
          label: 'Start Game',
          primary: true,
          onClick: function () {
            if (state.tool !== 'x') {
              state.tool = 'x';
              updateToolUI();
            }
            startNewPuzzle(size, diff);
          },
        },
        { label: active ? 'Keep Playing' : 'Close', onClick: hideOverlay },
      ],
      dismissible: true,
    });
    const diffWrap = el.overlay.querySelector('#pickDiff');
    if (diffWrap) {
      diffWrap.addEventListener('click', function (e) {
        const btn = e.target.closest ? e.target.closest('.pill') : null;
        if (!btn) return;
        sfxClick();
        diff = btn.dataset.diff;
        const all = diffWrap.querySelectorAll('.pill');
        for (let i = 0; i < all.length; i++) all[i].classList.toggle('active', all[i] === btn);
      });
    }
    const sizeWrap = el.overlay.querySelector('#pickSize');
    if (sizeWrap) {
      sizeWrap.addEventListener('click', function (e) {
        const btn = e.target.closest ? e.target.closest('.pill') : null;
        if (!btn) return;
        sfxClick();
        size = Number(btn.dataset.n);
        const all = sizeWrap.querySelectorAll('.pill');
        for (let i = 0; i < all.length; i++) all[i].classList.toggle('active', all[i] === btn);
      });
    }
  }

  function showScores() {
    if (state.demon || state.generating) return;
    const s = loadScores();
    let body = '<p class="panel-text">Total score: <strong class="score-total">' + s.total + '</strong></p>' +
      '<p class="hint-note">Best score and fastest time for each board.</p>';
    for (let k = 0; k < DIFF_KEYS.length; k++) {
      const dk = DIFF_KEYS[k];
      body += '<div class="pick-head">' + DIFFS[dk].name + '</div><div class="score-table">' +
        '<div class="score-row score-head"><span>Size</span><span>Best score</span><span>Best time</span></div>';
      for (let si = 0; si < SIZES.length; si++) {
        const n = SIZES[si];
        const e = s.best[dk + '-' + n];
        const cur = state.difficulty === dk && state.n === n;
        body += '<div class="score-row' + (cur ? ' current' : '') + '"><span>' + n + '×' + n + '</span><span>' +
          (e ? String(e.score) : '—') + '</span><span>' + (e ? formatTime(e.time) : '—') + '</span></div>';
      }
      body += '</div>';
    }
    showPanel({
      title: 'High Scores',
      body: body,
      variant: 'scores',
      actions: [{ label: 'Close', primary: true, onClick: hideOverlay }],
      dismissible: true,
    });
  }

  /* ---------- Puzzle loading ---------- */

  function loadPuzzle(p, difficulty) {
    state.n = p.n;
    state.region = p.region;
    state.solution = p.solution;
    state.difficulty = DIFFS[difficulty] ? difficulty : (DIFFS[state.difficulty] ? state.difficulty : 'easy');
    state.marks = new Array(p.n * p.n).fill(0);
    state.hinted = new Set();
    state.hintSkull = new Set();
    state.skullShift = (p.n * 5 + p.solution[0] * 7 + p.solution[p.n - 1] * 3) % SKULL_IMAGES.length;
    state.lives = MAX_LIVES;
    state.mistakes = 0;
    state.usedHints = 0;
    state.elapsed = 0;
    state.paused = false;
    state.drag = null;
    state.stroke = null;
    state.lastTap = null;
    state.undo = [];
    state.demon = null;
    state.status = 'playing';
    hideOverlay();
    stopFx();
    buildBoard();
    renderLives();
    updateGameTag();
    updateToolUI();
    updateHintUI();
    updateUndoUI();
    startTimer();
  }

  function resetRound() {
    if (state.generating || !state.region) return;
    loadPuzzle({ n: state.n, region: state.region, solution: state.solution }, state.difficulty);
  }

  function finishGenerate(n, p, difficulty) {
    state.generating = false;
    if (!p) {
      state.status = 'loading';
      showPanel({
        icon: ICON_TRIBAL,
        title: 'Oops',
        text: 'Could not make a puzzle. Try again.',
        actions: [{ label: 'Try Again', primary: true, onClick: function () { startNewPuzzle(n, difficulty); } }],
      });
      return;
    }
    loadPuzzle(p, difficulty);
  }

  function startNewPuzzle(n, difficulty) {
    if (state.generating) return;
    difficulty = DIFFS[difficulty] ? difficulty : state.difficulty;
    state.generating = true;
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    state.status = 'loading';
    state.drag = null;
    stopFx();

    if (n >= 8) {
      // Slower sizes: show a loading panel first so it can paint.
      showPanel({
        icon: ICON_GOLD,
        title: 'Summoning...',
        text: 'Digging up a fresh board',
        variant: 'loading',
      });
      setTimeout(function () {
        let p = null;
        try { p = generatePuzzle(n); } catch (err) { console.error(err); }
        finishGenerate(n, p, difficulty);
      }, 40);
    } else {
      let p = null;
      try { p = generatePuzzle(n); } catch (err) { console.error(err); }
      finishGenerate(n, p, difficulty);
    }
  }

  /* ---------- Particles ---------- */

  const fx = el.fx;
  const fxCtx = fx.getContext('2d');
  const FX_COLORS = ['#8dff3a', '#b06bff', '#f6e7c1', '#ffb347', '#6d7cff', '#1fd3b8', '#ff6b9d'];
  let particles = [];
  let fxRaf = 0;
  let fxLast = 0;

  function resizeFx() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fx.width = Math.round(window.innerWidth * dpr);
    fx.height = Math.round(window.innerHeight * dpr);
    fx.style.width = window.innerWidth + 'px';
    fx.style.height = window.innerHeight + 'px';
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnBurst(x, y, count, angleMin, angleMax, speedMin, speedMax) {
    for (let i = 0; i < count; i++) {
      const a = angleMin + Math.random() * (angleMax - angleMin);
      const sp = speedMin + Math.random() * (speedMax - speedMin);
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 4 + Math.random() * 5,
        color: FX_COLORS[Math.floor(Math.random() * FX_COLORS.length)],
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.3,
        shape: Math.floor(Math.random() * 3),
        life: 0,
        ttl: 110 + Math.random() * 70,
        gravity: 0.16 + Math.random() * 0.06,
      });
    }
  }

  function launchParticles() {
    stopFx();
    resizeFx();
    particles = [];
    const w = window.innerWidth;
    const h = window.innerHeight;
    spawnBurst(w * 0.5, h * 0.34, 80, 0, Math.PI * 2, 2.5, 9);
    spawnBurst(0, h * 0.78, 60, -Math.PI * 0.36, -Math.PI * 0.18, 7, 14);
    spawnBurst(w, h * 0.78, 60, -Math.PI * 0.82, -Math.PI * 0.64, 7, 14);
    fxLast = performance.now();
    fxRaf = requestAnimationFrame(fxTick);
  }

  function fxTick(now) {
    fxRaf = 0;
    const dt = Math.min(2.5, (now - fxLast) / 16.6667);
    fxLast = now;
    const w = window.innerWidth;
    const h = window.innerHeight;
    fxCtx.clearRect(0, 0, w, h);
    let alive = 0;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.ttl) continue;
      p.vy += p.gravity * dt;
      p.vx *= Math.pow(0.992, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.y > h + 24) {
        p.life = p.ttl;
        continue;
      }
      alive++;
      const fade = Math.min(1, (p.ttl - p.life) / 25);
      fxCtx.globalAlpha = fade;
      fxCtx.fillStyle = p.color;
      fxCtx.save();
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.rot);
      const s = p.size;
      if (p.shape === 0) {
        fxCtx.fillRect(-s / 2, -s / 2, s, s * 0.6);
      } else if (p.shape === 1) {
        fxCtx.beginPath();
        fxCtx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
        fxCtx.fill();
      } else {
        fxCtx.beginPath();
        fxCtx.moveTo(0, -s * 0.6);
        fxCtx.lineTo(s * 0.55, s * 0.45);
        fxCtx.lineTo(-s * 0.55, s * 0.45);
        fxCtx.closePath();
        fxCtx.fill();
      }
      fxCtx.restore();
    }
    fxCtx.globalAlpha = 1;
    if (alive > 0) {
      fxRaf = requestAnimationFrame(fxTick);
    } else {
      particles = [];
    }
  }

  function stopFx() {
    if (fxRaf) {
      cancelAnimationFrame(fxRaf);
      fxRaf = 0;
    }
    particles = [];
    if (fx.width && fx.height) {
      fxCtx.save();
      fxCtx.setTransform(1, 0, 0, 1, 0, 0);
      fxCtx.clearRect(0, 0, fx.width, fx.height);
      fxCtx.restore();
    }
  }

  window.addEventListener('resize', function () {
    if (fxRaf) resizeFx();
  });

  /* ---------- Pointer input ---------- */

  function cellFromPoint(x, y) {
    const target = document.elementFromPoint(x, y);
    if (!target) return null;
    const cell = target.closest ? target.closest('.cell') : null;
    if (!cell || cell.parentElement !== el.board) return null;
    return cell;
  }

  function paintLine(r0, c0, r1, c1) {
    const n = state.n;
    const dr = Math.abs(r1 - r0);
    const dc = Math.abs(c1 - c0);
    const sr = r0 < r1 ? 1 : -1;
    const sc = c0 < c1 ? 1 : -1;
    let err = dr - dc;
    let r = r0;
    let c = c0;
    for (let guard = 0; guard < 64; guard++) {
      const i = r * n + c;
      if (state.marks[i] === 0) paintX(r, c);
      if (r === r1 && c === c1) break;
      const e2 = 2 * err;
      if (e2 > -dc) { err -= dc; r += sr; }
      if (e2 < dr) { err += dr; c += sc; }
    }
  }

  el.board.addEventListener('contextmenu', function (e) {
    e.preventDefault();
  });

  el.board.addEventListener('pointerdown', function (e) {
    if (state.status !== 'playing' || state.demon) return;
    const cell = e.target.closest ? e.target.closest('.cell') : null;
    if (!cell || cell.parentElement !== el.board) return;
    e.preventDefault();
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);

    if (e.button === 2) {
      clearCell(r, c);
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    if (state.tool === 'skull') {
      placeSkull(r, c);
      return;
    }

    // X tool
    const i = r * state.n + c;
    state.stroke = { pushed: false };
    state.drag = {
      id: e.pointerId,
      moved: false,
      painted: state.marks[i] === 0,
      r: r,
      c: c,
      lr: r,
      lc: c,
      x: e.clientX,
      y: e.clientY,
    };
    if (state.marks[i] === 0) paintX(r, c);
  });

  el.board.addEventListener('pointermove', function (e) {
    const d = state.drag;
    if (!d || e.pointerId !== d.id || state.tool !== 'x' || state.status !== 'playing') return;
    if (!d.moved) {
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (dx * dx + dy * dy < 64) return;
      d.moved = true;
    }
    if (e.cancelable) e.preventDefault();
    const cell = cellFromPoint(e.clientX, e.clientY);
    if (!cell) return;
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    if (r === d.lr && c === d.lc) return;
    paintLine(d.lr, d.lc, r, c);
    d.lr = r;
    d.lc = c;
  });

  function finishDrag(e, cancelled) {
    const d = state.drag;
    if (!d) return;
    if (e && e.pointerId !== d.id) return;
    state.drag = null;
    state.stroke = null;
    if (cancelled || state.demon) return;
    if (state.status !== 'playing' || state.tool !== 'x') return;
    const r = d.r;
    const c = d.c;
    const i = r * state.n + c;
    const m = state.marks[i];

    const isTap = !d.moved || (d.lr === r && d.lc === c);
    // A tap on an existing tombstone, skull or orange X clears it. A small
    // finger roll inside the same cell still counts as a tap.
    if (!d.painted && m !== 0) {
      if (!isTap) return;
      const last = state.lastTap;
      if (m === 1 && last && last.i === i && (performance.now() - last.t) <= DOUBLE_TAP_MS) {
        // Double tap: the first tap put this tombstone. Take it back and put a skull.
        state.lastTap = null;
        state.marks[i] = 0;
        state.hinted.delete(i);
        state.hintSkull.delete(i);
        if (state.undo.length) state.undo.pop();
        placeSkull(r, c);
        updateUndoUI();
      } else {
        clearCell(r, c);
      }
      return;
    }
    // A drag stroke has already painted its tombstones. A tap on an empty
    // cell put its tombstone on pointerdown. Remember it, so a quick second
    // tap on the same cell turns it into a skull.
    if (d.painted && !d.moved) {
      state.lastTap = { i: i, t: performance.now() };
    }
  }

  el.board.addEventListener('pointerup', function (e) { finishDrag(e, false); });
  el.board.addEventListener('pointercancel', function (e) { finishDrag(e, true); });
  window.addEventListener('pointerup', function (e) {
    const d = state.drag;
    if (d && e.pointerId === d.id) {
      // Pointer was released outside the board: cancel the tap.
      state.drag = null;
      state.stroke = null;
    }
  });

  /* ---------- UI events ---------- */

  function hasBoardMarks() {
    for (let i = 0; i < state.marks.length; i++) {
      if (state.marks[i] !== 0) return true;
    }
    return false;
  }

  // Ask before a button throws away marks that are already on the board.
  function confirmLeave(opts) {
    showPanel({
      title: opts.title,
      text: opts.text,
      variant: 'confirm',
      actions: [
        { label: 'Keep playing', primary: true, onClick: hideOverlay },
        { label: opts.confirmLabel, onClick: opts.onConfirm },
      ],
      dismissible: true,
    });
  }

  el.toolX.addEventListener('click', function () {
    if (state.demon) return;
    sfxClick();
    state.tool = 'x';
    updateToolUI();
  });

  el.toolSkull.addEventListener('click', function () {
    if (state.demon) return;
    sfxClick();
    state.tool = 'skull';
    updateToolUI();
  });

  el.newBtn.addEventListener('click', function () {
    if (state.generating || state.demon) return;
    sfxClick();
    openNewGamePanel();
  });

  el.scoresBtn.addEventListener('click', function () {
    if (state.generating || state.demon) return;
    sfxClick();
    showScores();
  });

  el.resetBtn.addEventListener('click', function () {
    if (state.generating || state.demon) return;
    if (state.status === 'won') return;
    sfxClick();
    if (state.status === 'playing' && hasBoardMarks()) {
      confirmLeave({
        title: 'Restart this puzzle?',
        text: 'Your marks will be cleared. The same puzzle starts again.',
        confirmLabel: 'Restart',
        onConfirm: function () { resetRound(); },
      });
      return;
    }
    resetRound();
  });

  el.hintRevealBtn.addEventListener('click', function () { useHint('reveal'); });
  el.hintExplainBtn.addEventListener('click', function () { useHint('explain'); });
  el.hintDemonBtn.addEventListener('click', function () { useHint('demon'); });
  el.undoBtn.addEventListener('click', undoMove);

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      pauseTimer();
    } else if (el.overlay.classList.contains('hidden')) {
      resumeTimer();
    }
  });

  el.soundBtn.addEventListener('click', function () {
    if (state.demon) return;
    if (el.overlay.querySelector('.panel.sound')) {
      sfxClick();
      hideOverlay();
    } else {
      openSoundPanel();
    }
  });

  el.helpBtn.addEventListener('click', function () {
    if (state.demon) return;
    sfxClick();
    if (el.overlay.querySelector('.panel.help')) {
      closeHelp();
    } else {
      showHelp();
    }
  });

  el.overlay.addEventListener('click', function (e) {
    if (e.target === el.overlay && el.overlay.dataset.dismissible === '1') {
      sfxClick();
      hideOverlay();
    }
  });

  /* ---------- Sound panel (volume and mute) ---------- */

  function openSoundPanel() {
    if (state.demon) return;
    sfxClick();
    const pct = Math.round(state.volume * 100);
    const muted = state.volume <= 0;
    const body =
      '<div class="vol-row">' +
      '<input class="vol-slider" id="volSlider" type="range" min="0" max="100" step="5" value="' + pct + '" aria-label="Volume">' +
      '<span class="vol-pct" id="volPct">' + pct + '%</span>' +
      '</div>' +
      '<p class="hint-note" id="volNote">' + (muted ? 'Sound is muted.' : 'Set the volume for all sounds.') + '</p>';
    showPanel({
      title: 'Sound',
      body: body,
      variant: 'sound',
      actions: [
        { label: muted ? 'Unmute' : 'Mute', onClick: toggleMute },
        { label: 'Done', primary: true, onClick: hideOverlay },
      ],
      dismissible: true,
    });
    const slider = el.overlay.querySelector('#volSlider');
    const pctEl = el.overlay.querySelector('#volPct');
    const noteEl = el.overlay.querySelector('#volNote');
    slider.addEventListener('input', function () {
      setVolume(Number(slider.value) / 100);
      pctEl.textContent = Math.round(state.volume * 100) + '%';
      noteEl.textContent = state.volume <= 0 ? 'Sound is muted.' : 'Set the volume for all sounds.';
    });
    slider.addEventListener('change', function () {
      if (state.volume > 0) sfxMark();
    });
  }

  function toggleMute() {
    if (state.volume > 0) {
      setVolume(0);
    } else {
      setVolume(state.lastVolume > 0 ? state.lastVolume : DEFAULT_VOLUME);
    }
    openSoundPanel();
  }

  /* ---------- Grymmest Gaming logo: tap for MYEH, once per day ---------- */

  let eggAudio = null;
  let memoryMyehAt = 0;

  function getMyehAt() {
    try {
      const v = window.localStorage.getItem(MYEH_KEY);
      if (v !== null && v !== '' && isFinite(Number(v))) return Number(v);
    } catch (err) {}
    return memoryMyehAt;
  }

  function setMyehAt(v) {
    memoryMyehAt = v;
    try { window.localStorage.setItem(MYEH_KEY, String(v)); } catch (err) {}
  }

  // Same local date as the last play: already played today.
  function playedToday() {
    const last = getMyehAt();
    if (!last || last <= 0) return false;
    return new Date(last).toDateString() === new Date().toDateString();
  }

  // One tap on the logo plays MYEH. It resets at local midnight.
  // No panel, no text, no hint.
  function playMyeh() {
    if (state.volume <= 0) return;
    if (playedToday()) return;
    const prev = getMyehAt();
    setMyehAt(Date.now());
    try {
      if (!eggAudio) {
        eggAudio = new Audio('audio/easteregg.mp3');
        eggAudio.preload = 'auto';
      }
      eggAudio.volume = state.volume;
      eggAudio.currentTime = 0;
      const p = eggAudio.play();
      if (p && p.catch) p.catch(function () { setMyehAt(prev); });
    } catch (err) {
      setMyehAt(prev);
    }
  }

  el.logoBtn.addEventListener('click', playMyeh);

  /* ---------- Start ---------- */

  renderLives();
  updateToolUI();
  state.hints = loadHints();
  updateHintUI();
  updateUndoUI();
  state.volume = loadVolume();
  state.lastVolume = state.volume > 0 ? state.volume : DEFAULT_VOLUME;
  applyVolume();
  startNewPuzzle(5, 'easy');
})();
