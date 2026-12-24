import { icon, fish, sprite } from './art.mjs';
import { draw } from './scene.mjs';
import { Camera } from './camera.mjs';
import { CastRecorder, canRecord } from './demo.mjs';
let recordRequested = false,
  demo,
  downloadURL;
function clearDemo() {
  recordRequested = false;
  demo?.cancel();
  demo = null;
  if (downloadURL) URL.revokeObjectURL(downloadURL);
  downloadURL = null;
}

const $ = (id) => document.getElementById(id);
const dlg = $('popup'),
  video = $('self'),
  hold = $('hold');
// The trace is a short history of float positions, cleared with the camera.
const trace = $('trace').getContext('2d');
const trail = [];
function clearTrace() {
  trail.length = 0;
  trace.clearRect(0, 0, 360, 46);
}
function addPoint(now, value) {
  trail.push({ now, value });
  while (trail[0]?.now < now - 6800) trail.shift();
  trace.clearRect(0, 0, 360, 46);
  trace.fillStyle = '#665169';
  for (let i = 4; i < 353; i += 8) trace.fillRect(i, 23, 4, 1);
  trace.strokeStyle = '#7ce9c2';
  trace.lineWidth = 3;
  trace.lineJoin = 'round';
  trace.beginPath();
  for (const point of trail) trace.lineTo(350 - (now - point.now) * 0.05, 40 - point.value * 34);
  trace.stroke();
  trace.fillStyle = '#ffe982';
  trace.fillRect(347, 37 - value * 34, 7, 7);
}
const read = (name, fallback) => {
  try {
    return JSON.parse(localStorage.getItem('stillwater.' + name)) ?? fallback;
  } catch {
    return fallback;
  }
};
function save(name, data) {
  try {
    localStorage.setItem('stillwater.' + name, JSON.stringify(data));
  } catch {
    $('status').textContent = 'Storage unavailable. Your changes will last until you close this tab.';
  }
}
let journal = read('fish', {});
if (!journal || typeof journal !== 'object' || Array.isArray(journal)) journal = {};
for (const id of Object.keys(journal)) {
  const entry = journal[id];
  if (
    !Object.hasOwn(fish, id) ||
    !Number.isSafeInteger(entry?.n) ||
    entry.n < 1 ||
    !Number.isSafeInteger(entry.best)
  )
    delete journal[id];
}
const settings = {
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  toggle: false,
  preview: true,
  ...read('settings', {}),
};
let configured = false;
fetch('/api/config')
  .then((r) => r.json())
  .then((d) => (configured = d.configured))
  .catch(() => {});
let playing = false,
  mode = 'button',
  camera,
  paused = false,
  screen = '',
  prevFocus,
  ending = false;
let count = 0,
  level = 0,
  target = 0,
  pressed = false,
  lifted = false,
  bite = 0,
  signalAt = 0,
  startedAt = 0,
  lastHint = '',
  lastPhase = '';
let sound = false,
  rafTime = performance.now(),
  sceneDirty = true;
const ambience = new Audio('/audio/shore.mp3'),
  splash = new Audio('/audio/splash.mp3');
ambience.loop = true;
ambience.volume = 0.65;
splash.volume = 0.45;
const labels = { button: 'Button controls', spectra: 'SmartSpectra', motion: 'Local motion' };
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)));

function setSound(on) {
  sound = on;
  const label = on ? 'Turn sound off' : 'Turn sound on';
  $('audio').innerHTML = icon(on ? 'sound' : 'mute');
  $('audio').title = label;
  $('audio').setAttribute('aria-label', label);
  if (on)
    ambience.play().catch(() => {
      if (sound) setSound(false);
    });
  else {
    ambience.pause();
    splash.pause();
  }
}
function plop() {
  if (sound) {
    splash.currentTime = 0;
    splash.play().catch(() => {});
  }
}
function applySettings() {
  document.body.classList.toggle('reduced', settings.reduced);
  sceneDirty = true;
}
applySettings();

const button = (action, label, cls = '', alt = '') =>
  '<button class="pixel ' +
  cls +
  '" data-action="' +
  action +
  '" ' +
  (alt ? 'aria-label="' + alt + '"' : '') +
  '>' +
  label +
  '</button>';
const link = (action, label) =>
  '<button class="link" data-action="' + action + '">' + label + '</button>';
const footer = (...items) => '<footer>' + items.join('') + '</footer>';
const choice = (id, glyph, name, sub, cls = '') =>
  button(id, icon(glyph) + '<span>' + name + '<small>' + sub + '</small></span>', 'choice ' + cls);
const option = (id, title, caption) =>
  '<label class="row"><span><b>' +
  title +
  '</b><span class="info">' +
  caption +
  '</span></span><input type="checkbox" data-setting="' +
  id +
  '" ' +
  (settings[id] ? 'checked' : '') +
  '></label>';

function modal(id, title, body) {
  screen = id;
  const close =
    id === 'pause' || id === 'error' ? '' : button('close', icon('close'), 'close square', 'Close');
  if (!dlg.open) prevFocus = document.activeElement;
  dlg.innerHTML =
    '<div class="modal"><header><h2 id="popup-title" tabindex="-1">' +
    title +
    '</h2>' +
    close +
    '</header>' +
    body +
    '</div>';
  if (!dlg.open) dlg.showModal();
  $('popup-title').focus({ preventScroll: true });
  dlg.scrollTop = 0;
}
function dismiss() {
  screen = '';
  dlg.close();
  dlg.replaceChildren();
  prevFocus?.focus?.({ preventScroll: true });
}
function home() {
  stopInput();
  playing = false;
  paused = false;
  ending = false;
  count = 0;
  level = 0;
  target = 0;
  bite = 0;
  $('home').hidden = false;
  $('play').hidden = true;
  $('pause').hidden = true;
  $('journal').hidden = false;
  $('settings').hidden = false;
  dismiss();
  $('start').focus({ preventScroll: true });
  sceneDirty = true;
}
function closeModal() {
  if (screen === 'pause') {
    if (mode === 'button') play(mode);
    else consent(mode);
  } else if (screen === 'error') showStart();
  else if (screen === 'catch') home();
  else if (playing) pause();
  else dismiss();
}
function showStart() {
  modal(
    'start',
    'Choose your controls',
    '<p>Bring a fish to the dock with three gentle rises and falls. Go at your own pace.</p>' +
      footer(
        choice(
          'spectra',
          'camera',
          'Play with your breath',
          'Presage SmartSpectra · 18+ · ' + (configured ? 'key ready' : 'API key'),
          'gold'
        ),
        choice('motion', 'hand', 'Play with motion', 'Camera only · No key needed'),
        choice('button', 'key', 'Play with a button', 'Space, mouse or touch · Camera off')
      ) +
      '<p class="info under">Camera modes ask for your permission first.</p>'
  );
}
const sdkPrivacy =
  '<p class="info">Camera images stay on this computer. Stillwater never saves camera footage or raw measurements. SmartSpectra sends device and usage data to Presage and automatically shares derived measurements for AI Insights with Presage and Anthropic. Optional telemetry is off.</p>' +
  '<details class="info"><summary>Data retention and deletion</summary>Presage keeps Insights requests and responses while the developer account is active, then for up to 60 days. Usage records may last a year. Request deletion at support@presagetech.com. <a href="https://presagetech.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer">Read the SDK policy</a></details>';
function consent(kind) {
  const sdk = kind === 'spectra';
  const entry =
    sdk && !configured
      ? '<label class="key" for="secret">Presage API key</label><input id="secret" type="password" autocomplete="off" required maxlength="512" placeholder="Enter a key for this cast"><p class="info">Kept in memory for this cast. <a target="_blank" rel="noopener noreferrer" href="https://physiology.presagetech.com/">Get a Presage key</a></p>'
      : '';
  const detail = sdk
    ? '<p>Keep your face and upper chest in view. Breathe comfortably to move the float.</p>' +
      sdkPrivacy
    : '<p>Gently raise and lower your shoulders or a hand in front of your chest. Each rise and fall reels the fish closer.</p>' +
      '<p class="info">This mode senses movement in your browser. It uses no SmartSpectra key and measures no vital signs. Camera frames stay in this tab and are never saved.</p>';
  modal(
    kind,
    sdk ? 'Fish with your breath' : 'Fish with motion',
    detail +
      entry +
      '<p class="info under">Keep others out of view. The camera stops on pause, tab change, catch or after three minutes.</p>' +
      (sdk
        ? '<label class="consent"><input type="checkbox" id="consent" required><span>I’m 18 or older and agree to camera processing and automatic AI Insights for this cast.</span></label>'
        : '') +
      (sdk && canRecord && count === 0
        ? '<label class="consent"><input id="record" type="checkbox"><span>Record this cast <small class="info">(optional)</small><br><span class="info">Save gameplay and the visible breathing trace as a local video. No webcam images, sound, keys or automatic uploads. Pausing discards the clip.</span></span></label>'
        : '') +
      footer(
        button('agree', icon('camera') + 'Allow camera &amp; play', 'gold'),
        link('start', 'Back to controls')
      )
  );
}
function how() {
  const step = (n, title, text) =>
    '<div class="step"><span>' + n + '</span><div><b>' + title + '</b>' + text + '</div></div>';
  modal(
    'how',
    'How to Play',
    step(
      1,
      'Cast your line',
      'Choose SmartSpectra to play with your breathing. Sit comfortably with your face and upper chest in view.'
    ) +
      step(
        2,
        'Watch the float',
        'Breathe naturally as the float rises and falls. Each full wave brings the fish closer. Rest whenever you like. No need to hold your breath.'
      ) +
      step(
        3,
        'Discover a fish',
        'After three waves, your catch joins the Fish Journal. Find all nine species at your own pace.'
      ) +
      '<p class="note">You can also move a hand in camera view, or hold and release Space or the onscreen button. Settings includes a tap toggle.</p>' +
      footer(button('start', icon('play') + 'Start Fishing', 'gold'))
  );
}
function preferences() {
  modal(
    'settings',
    'Settings',
    option('reduced', 'Reduced motion', 'Keep the scenery still and limit splash effects.') +
      option('toggle', 'Tap instead of hold', 'Tap once to lift and again to lower the float.') +
      option('preview', 'Show camera preview', 'See your framing while using the camera.') +
      '<p class="info">This browser stores only settings and your fish collection. Stillwater is a game, not a medical tool.</p>' +
      footer(button('close', 'Done', 'gold'), link('privacy', 'Camera &amp; privacy'))
  );
}
function privacy() {
  modal(
    'privacy',
    'Camera &amp; privacy',
    '<p>Playing with a button needs no camera. Motion mode compares nearby frames inside this tab. SmartSpectra uses your camera’s chest movement trace through a local server.</p>' +
      sdkPrivacy +
      footer(button('settings', 'Back to Settings', 'gold'))
  );
}
function showJournal() {
  const entries = fish
    .map((f) => {
      const known = journal[f.id]?.n > 0;
      return (
        '<button class="entry" ' +
        (known ? 'data-action="fish-' + f.id + '"' : 'disabled aria-label="Undiscovered fish"') +
        '>' +
        sprite(f.id, !known) +
        (known ? f.name : '???') +
        '</button>'
      );
    })
    .join('');
  const total = fish.reduce((a, f) => a + (journal[f.id]?.n || 0), 0);
  modal(
    'journal',
    'Fish Journal',
    '<p>' +
      fish.filter((f) => journal[f.id]?.n).length +
      ' of 9 species found · ' +
      total +
      ' caught</p><div class="journal-grid">' +
      entries +
      '</div>' +
      '<p class="info">Your collection stays in this browser.</p>' +
      footer(
        button(total ? 'close' : 'start', total ? 'Back to Lake' : 'Start Fishing', 'gold'),
        total ? link('clear', 'Clear journal') : ''
      )
  );
}
function catchInfo(id, length, isNew) {
  const f = fish[id],
    entry = journal[id];
  const card =
    '<div class="catch"><div class="eyebrow">' +
    (isNew ? 'New discovery · ' : '') +
    f.rarity +
    '</div>' +
    sprite(id) +
    '<h3>' +
    f.name +
    '</h3><p>' +
    (length ? length + ' cm · ' : '') +
    'Best ' +
    entry.best +
    ' cm · Caught ' +
    entry.n +
    '</p>' +
    '<p class="flavor">' +
    f.description +
    '</p></div>';
  if (length)
    modal(
      'catch',
      'Fish caught!',
      card +
        (demo
          ? '<div class="under" id="export"><p role="status" class="info">Finishing your recording…</p></div>'
          : '') +
        footer(
          button('again', icon('play') + 'Cast Again', 'gold'),
          button('collection', icon('book') + 'Fish Journal'),
          link('home', 'Back to lake')
        )
    );
  else modal('entry', 'Fish Journal', card + footer(button('journal', 'Back to Journal', 'gold')));
}
function complete() {
  if (ending) return;
  ending = true;
  if (demo) demo.paint(3, 'Fish caught!');
  stopInput(true);
  const pool = fish.flatMap((f) => {
    const weight = [10, 10, 10, 7, 7, 7, 4, 4, 2][f.id] * (journal[f.id] ? 1 : 6);
    return Array(weight).fill(f);
  });
  const f = pool[Math.floor(Math.random() * pool.length)];
  const length = Math.round(f.min + Math.random() * (f.max - f.min));
  if (demo) {
    const current = demo;
    demo.finish(f.name, length, (blob) => {
      if (demo !== current || !$('export')) return;
      downloadURL = URL.createObjectURL(blob);
      const download = document.createElement('a');
      download.href = downloadURL;
      download.download = 'Stillwater-SmartSpectra.webm';
      download.textContent = 'Download demo video';
      $('export').replaceChildren(download);
    });
  }
  const entry = journal[f.id] || { n: 0, best: 0 };
  journal[f.id] = { n: entry.n + 1, best: Math.max(entry.best, length) };
  save('fish', journal);
  playing = false;
  $('play').hidden = true;
  $('pause').hidden = true;
  const present = () => catchInfo(f.id, length, entry.n === 0);
  if (settings.reduced) {
    present();
    return;
  }
  const leap = document.createElement('div');
  leap.className = 'leap';
  leap.innerHTML = sprite(f.id);
  $('world').append(leap);
  // Stop capture before the reveal. Catch data has already been committed.
  setTimeout(() => {
    leap.remove();
    present();
  }, 850);
}

function cue(text, tip) {
  if ($('cue').textContent !== text) $('cue').textContent = text;
  if ($('tip').textContent !== tip) $('tip').textContent = tip;
}
function updateTicks() {
  $('ticks').innerHTML = [0, 1, 2].map((i) => sprite(0, i >= count)).join('');
  $('progress').textContent = count + ' / 3 waves';
  $('status').textContent = count + ' of 3 waves complete';
}
function score() {
  if (!playing || paused || ending) return;
  count++;
  bite = 1;
  updateTicks();
  plop();
  if (count >= 3) complete();
}
function stopInput(keepDemo = false) {
  if (!keepDemo) clearDemo();
  clearTrace();
  camera?.stop();
  camera = null;
  video.hidden = true;
  setPressed(false);
  lifted = false;
  signalAt = 0;
  lastHint = '';
  lastPhase = '';
}
function pause() {
  stopInput();
  paused = true;
  target = level = 0;
  sceneDirty = true;
  modal(
    'pause',
    'Fishing paused',
    '<p>' +
      count +
      ' of 3 waves complete. Your progress is safe.' +
      (mode !== 'button' ? ' The camera is off.' : '') +
      '</p>' +
      footer(
        button('resume', icon('play') + 'Resume', 'gold'),
        button('start', 'Change Controls'),
        link('home', 'End this cast')
      )
  );
}
function fail(message) {
  stopInput();
  paused = true;
  modal(
    'error',
    'Camera off',
    '<p id="error-message"></p>' +
      footer(
        button('button', 'Continue with a Button', 'gold'),
        button('start', 'Choose Controls'),
        link('home', 'Back to lake')
      )
  );
  $('error-message').textContent = message;
}
function receive(data) {
  if (!playing || paused || !camera) return;
  signalAt = performance.now();
  if (data.type === 'opened') {
    video.hidden = !settings.preview;
    $('source').textContent = labels[mode] + ' · Camera on';
    cue('Connecting to Presage', 'Keep your face and upper chest in the frame.');
    return;
  }
  if (data.type === 'ready') {
    video.hidden = !settings.preview;
    let recording = '';
    if (recordRequested && mode === 'spectra') {
      try {
        demo = new CastRecorder();
        recording = ' · REC';
      } catch {
        recording = ' · Recording unavailable';
      }
    }
    $('source').textContent = labels[mode] + ' · Camera on' + recording;
    cue(
      'Finding your rhythm',
      mode === 'motion'
        ? 'Slowly lift and lower a hand in front of your chest.'
        : 'Keep your face and chest in view. Breathe naturally.'
    );
    return;
  }
  if (data.type === 'hint') {
    clearTrace();
    lastHint = data.message;
    lastPhase = '';
    target = 0;
    cue(
      lastHint ? 'Adjust your position' : 'Finding your rhythm',
      lastHint || 'Sit comfortably and breathe naturally.'
    );
    return;
  }
  if (data.type !== 'control') return;
  lastHint = '';
  target = data.level;
  if (data.phase === 'rise' || data.phase === 'fall') addPoint(signalAt, target);
  else clearTrace();
  if (data.cycle) {
    score();
    if (ending) return;
  }
  if (data.phase === lastPhase) return;
  lastPhase = data.phase;
  const local = mode === 'motion';
  if (data.phase === 'settling' || data.phase === 'still' || data.phase === 'position') {
    cue(
      'Finding your rhythm',
      local
        ? 'Move a hand up and down in front of your chest.'
        : 'Stay in frame and breathe at a comfortable pace.'
    );
  } else {
    const up = data.phase === 'rise';
    cue(
      up ? 'Let the float rise' : 'Let the float settle',
      local
        ? up
          ? 'Gently lift your hand or shoulders.'
          : 'Gently lower your hand or shoulders.'
        : 'Breathe naturally. The float follows your chest movement.'
    );
  }
}
function play(kind, key = '', record = false) {
  stopInput();
  recordRequested = record && kind === 'spectra' && !count;
  dismiss();
  mode = kind;
  playing = true;
  paused = false;
  ending = false;
  target = level = 0;
  $('home').hidden = true;
  $('play').hidden = false;
  $('pause').hidden = false;
  $('journal').hidden = true;
  $('settings').hidden = true;
  $('source').textContent = labels[kind] + (kind === 'button' ? ' · Camera off' : '');
  const manual = kind === 'button';
  $('stop').hidden = manual;
  hold.hidden = !manual;
  video.hidden = true;
  $('trace').hidden = manual || settings.reduced;
  document.querySelector('.meter').hidden = !manual && !settings.reduced;
  updateTicks();
  $('play').focus({ preventScroll: true });
  sceneDirty = true;
  if (manual) {
    manualCue();
    return;
  }
  cue('Waiting for camera', 'Allow access in your browser to begin.');
  startedAt = performance.now();
  camera = new Camera(video, receive, fail);
  camera.start(kind, key);
}
function manualCue() {
  const tap = settings.toggle;
  let title = pressed ? 'Lifting the float' : level > 0.01 ? 'Float settling' : 'Lift the float';
  if (pressed && lifted) title = tap ? 'Tap to lower' : 'Release to lower';
  const text = tap
    ? 'Tap the button or Space to lift. Tap again when the bar fills.'
    : 'Hold the button or Space until the bar fills, then release.';
  cue(title, text);
  const label = pressed
    ? tap
      ? 'Tap to lower'
      : 'Release to lower'
    : tap
      ? 'Tap to lift'
      : 'Hold to lift';
  if (hold.textContent !== label) hold.textContent = label;
}
function setPressed(on) {
  pressed = on;
  hold.classList.toggle('pressed', pressed);
  hold.setAttribute('aria-pressed', String(pressed));
}
function press(on) {
  if (mode !== 'button' || !playing || paused || ending) return;
  if (on && !pressed && lifted) return;
  if (settings.toggle) {
    if (on) setPressed(!pressed);
  } else setPressed(on);
}
hold.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  hold.setPointerCapture(e.pointerId);
  press(true);
});
hold.addEventListener('lostpointercapture', () => press(false));
hold.addEventListener('pointerup', () => press(false));
hold.addEventListener('contextmenu', (e) => e.preventDefault());
hold.addEventListener('click', (e) => {
  if (e.detail === 0 && playing && !paused) setPressed(!pressed);
});
window.addEventListener('keydown', (e) => {
  if (dlg.open) {
    if (e.key === 'Enter' && e.target.id === 'secret') {
      e.preventDefault();
      $('consent').focus();
    }
    return;
  }
  if (playing && e.key === 'Escape') {
    e.preventDefault();
    pause();
  }
  if (
    e.code === 'Space' &&
    playing &&
    mode === 'button' &&
    (e.target === hold || e.target.tagName !== 'BUTTON')
  ) {
    e.preventDefault();
    if (!e.repeat) press(true);
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') press(false);
});
window.addEventListener('blur', () => {
  if (playing && mode === 'button') setPressed(false);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (playing && !paused) pause();
    ambience.pause();
    splash.pause();
  } else if (sound) ambience.play().catch(() => setSound(false));
});
window.addEventListener('pagehide', () => stopInput());
dlg.addEventListener('cancel', (e) => {
  e.preventDefault();
  closeModal();
});
dlg.addEventListener('click', (e) => {
  if (e.target === dlg && screen !== 'pause' && screen !== 'error') closeModal();
});
dlg.addEventListener('change', (e) => {
  const key = e.target.dataset.setting;
  if (key) {
    settings[key] = e.target.checked;
    save('settings', settings);
    applySettings();
  }
});
document.addEventListener('click', (e) => {
  const action = e.target.closest('button')?.dataset.action;
  if (!action) return;
  const actions = {
    audio: () => setSound(!sound),
    start: showStart,
    how,
    settings: preferences,
    privacy,
    journal: showJournal,
    home,
    close: closeModal,
    pause,
    stop: pause,
    button: () => play('button'),
    motion: () => consent('motion'),
    spectra: () => consent('spectra'),
    agree: () => {
      const field = $('secret');
      if (field && !field.value.trim()) {
        field.value = '';
        field.reportValidity();
        return;
      }
      if ($('consent') && !$('consent').reportValidity()) return;
      const key = field?.value.trim() || '';
      if (field) field.value = '';
      play(screen, key, $('record')?.checked);
    },
    resume: () => (mode === 'button' ? play(mode) : consent(mode)),
    again: () => {
      home();
      if (mode === 'button') play(mode);
      else consent(mode);
    },
    collection: () => {
      home();
      showJournal();
    },
    clear: () =>
      modal(
        'clear',
        'Clear your journal?',
        '<p>This removes all your catches and records from this browser. You can’t undo it.</p>' +
          footer(button('journal', 'Keep My Fish', 'gold'), link('confirm', 'Clear all catches'))
      ),
    confirm: () => {
      journal = {};
      save('fish', journal);
      showJournal();
    },
  };
  if (action.startsWith('fish-')) catchInfo(Number(action.slice(5)));
  else actions[action]?.();
});
let lastDraw = 0;
function tick(now) {
  const dt = Math.min(0.08, (now - rafTime) / 1000);
  rafTime = now;
  if (playing && !paused) {
    if (mode === 'button') {
      level = Math.max(0, Math.min(1, level + (pressed ? dt / 1.45 : -dt / 1.4)));
      if (level >= 0.999) lifted = true;
      if (level === 0 && lifted) {
        lifted = false;
        score();
      }
      if (playing) manualCue();
    } else {
      if (signalAt && now - signalAt > 2300 && !lastHint) {
        lastPhase = '';
        target = 0;
        clearTrace();
        cue('Waiting for a signal', 'Make sure your face and upper chest are visible.');
      }
      if (now - startedAt > 180000)
        fail('The camera stopped after three minutes. You can resume with your progress saved.');
      level += (target - level) * (1 - Math.exp(-dt * 8));
    }
    $('level').style.transform = 'scaleX(' + level + ')';
    $('level').parentNode.setAttribute('aria-valuenow', String(Math.round(level * 100)));
  }
  bite = Math.max(0, bite - dt * 1.7);
  if (sceneDirty || ((!settings.reduced || playing) && now - lastDraw > 1000 / 35)) {
    lastDraw = now;
    draw(now / 1000, { reduced: settings.reduced, playing, level, count, bite });
    if (playing && demo) demo.paint(count, $('cue').textContent);
    sceneDirty = false;
  }
  requestAnimationFrame(tick);
}
window.addEventListener('resize', () => (sceneDirty = true));
requestAnimationFrame(tick);
