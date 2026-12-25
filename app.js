// Atlas Fitness. All data stays on this device (localStorage).
const KEY = 'atlas-fitness-v1';        // same key as the old app, so your history carries over
const REST_KEY = 'atlas-rest-end';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BY_NAME = new Map(EXERCISES.map(e => [e.name, e]));
const GROUPS = ['All', 'Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Glutes', 'Core', 'Mobility', 'Cardio'];

const DEFAULT_PLANS = [
  { name: 'Chest & Arms', ex: ['Bench press', 'Chest press', 'Incline dumbbell press', 'Biceps curl', 'Triceps pushdown'] },
  { name: 'Legs', ex: ['Leg press', 'Leg curl', 'Leg extension', 'Calf raise'] },
  { name: 'Back & Shoulders', ex: ['Lat pulldown', 'Dumbbell row', 'Lateral raise', 'Reverse fly'] },
  { name: 'Full Body', ex: ['Goblet squat', 'Chest press', 'Lat pulldown', 'Biceps curl'] }
];

/* ---------- storage ---------- */
const arr = a => Array.isArray(a) ? a : [];
const num = (v, d = null) => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v)) ? Number(v) : d;
const str = v => String(v ?? '');
const cleanSets = s => arr(s).map(x => ({ kg: num(x?.kg, ''), reps: num(x?.reps, ''), done: !!x?.done }));
const cleanSession = w => ({ name: str(w?.name), date: str(w?.date), ex: arr(w?.ex).map(e => ({ name: str(e?.name), sets: cleanSets(e?.sets) })) });

// Coerces saved or imported data into a safe, complete shape.
function clean(d) {
  d = d || {};
  return {
    plans: Array.isArray(d.plans) ? d.plans.map(p => ({ name: str(p?.name), ex: arr(p?.ex).map(str) })) : structuredClone(DEFAULT_PLANS),
    history: arr(d.history).map(cleanSession),
    weights: arr(d.weights).map(w => ({ kg: num(w?.kg), date: str(w?.date) })).filter(w => w.kg !== null),
    cardio: arr(d.cardio).map(c => ({ type: str(c?.type), min: num(c?.min, 0), km: num(c?.km, 0), date: str(c?.date) })),
    food: arr(d.food).map(f => ({ cal: num(f?.cal, 0), protein: num(f?.protein, 0), date: str(f?.date) })),
    goal: num(d.goal), start: num(d.start),
    rest: num(d.rest, 90), note: str(d.note),
    active: d.active ? cleanSession(d.active) : null
  };
}

function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (raw && !localStorage.getItem(KEY + '-original')) localStorage.setItem(KEY + '-original', raw); // one-time safety copy
    return clean(JSON.parse(raw));
  } catch {
    try { if (raw) localStorage.setItem(KEY + '-unreadable', raw); } catch {}
    return clean(null);
  }
}
let db = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch { toast('Could not save. Export a backup from More.'); }
}

/* ---------- helpers ---------- */
const now = () => new Date().toISOString();
const fmt = d => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: x.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
const round = n => Math.round(n * 10) / 10;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const info = name => BY_NAME.get(name);
const isTimed = name => name === 'Plank' || info(name)?.group === 'Mobility';
const isBodyweight = name => isTimed(name) || info(name)?.equipment === 'Bodyweight';
const ytLink = name => `<a class="link" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(name + ' proper form')}">Search YouTube</a>`;
const btn = (label, a, cls = '', extra = '') => `<button type="button" class="${cls}" data-a="${a}" ${extra}>${label}</button>`;
let toastTimer;
function toast(t) {
  const el = $('#toast'); (document.querySelector('dialog[open]') || document.body).append(el); el.textContent = t; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

function sessionsFor(name) {
  return db.history.map(h => ({ date: h.date, sets: h.ex.filter(e => e.name === name).flatMap(e => e.sets.filter(s => s.done)) }))
    .filter(x => x.sets.length);
}
const lastSets = name => sessionsFor(name).at(-1)?.sets || [];
const setText = (s, name) => isTimed(name) ? `${s.reps} s` : `${s.kg || 0} kg × ${s.reps}`;
function bestSet(name) {
  return sessionsFor(name).flatMap(x => x.sets).reduce((b, s) =>
    !b || +s.kg > +b.kg || (+s.kg === +b.kg && +s.reps > +b.reps) ? s : b, null);
}

/* ---------- video ---------- */
function videoHTML(name) {
  const e = info(name);
  if (!e?.video) return `<p class="muted small">No built-in video for this one. ${ytLink(name)}</p>`;
  return `<video src="${VIDEO_BASE + e.video}" autoplay muted loop playsinline controls preload="metadata" aria-label="${esc(name)} demonstration"></video>
    ${e.note ? `<p class="muted small">${esc(e.note)}</p>` : ''}`;
}
document.addEventListener('error', e => {
  if (e.target.tagName !== 'VIDEO') return;
  const name = e.target.getAttribute('aria-label').replace(/ demonstration$/, '');
  e.target.outerHTML = `<p class="muted small">The video couldn't load. Check your connection. ${ytLink(name)}</p>`;
}, true);
const cuesHTML = name => info(name) ? `<ul class="cues">${info(name).cues.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : '';

/* ---------- pages ---------- */
let page = 'home', libGroup = 'All', libQuery = '', chartExercise = '';

function weekCount() {
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  return db.history.filter(h => new Date(h.date) >= d).length;
}
function nextPlanIndex() {
  const i = db.plans.findIndex(p => p.name === db.history.at(-1)?.name);
  return db.plans.length ? (i + 1) % db.plans.length : -1;
}

function weightCard() {
  const w = db.weights.at(-1)?.kg;
  const { start, goal } = db;
  let body = `<p class="muted">Set a goal to track your progress.</p>`;
  if (start !== null && goal !== null) {
    const cur = w ?? start;
    const pct = start === goal ? 100 : Math.max(0, Math.min(100, 100 * (start - cur) / (start - goal)));
    body = `<div class="big">${cur} <span>kg → ${goal} kg</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <p class="muted small">${round(Math.abs(start - cur))} kg ${cur <= start ? 'down' : 'up'} from ${start} kg · ${pct.toFixed(0)}% of the way</p>`;
  } else if (w !== undefined) body = `<div class="big">${w} <span>kg</span></div>`;
  return `<section class="card"><h3>Body weight</h3>${body}<div class="row">${btn('Log weight', 'weight', 'ghost')}${btn('Set goal', 'goal', 'ghost')}</div></section>`;
}

function historyCards(list) {
  return list.map(({ h, i }) => `<details class="card"><summary><b>${esc(h.name)}</b><span class="muted small">${fmt(h.date)} · ${plural(h.ex.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0), 'set')}</span></summary>
    ${h.ex.map(e => { const done = e.sets.filter(s => s.done); return done.length ? `<p class="small"><b>${esc(e.name)}</b><br><span class="muted">${done.map(s => setText(s, e.name)).join(', ')}</span></p>` : ''; }).join('')}
    ${btn('Delete session', 'del', 'danger small', `data-list="history" data-i="${i}"`)}</details>`).join('') || '<p class="empty">No workouts yet. Your first one will show up here.</p>';
}
const newest = list => list.map((h, i) => ({ h, i })).reverse();

const PAGES = {
  home() {
    const n = nextPlanIndex(), p = db.plans[n];
    const hero = db.active
      ? `<section class="card hero"><small>In progress</small><h2>${esc(db.active.name)}</h2>${btn('Resume workout', 'tab', 'full', 'data-tab="train"')}</section>`
      : p ? `<section class="card hero"><small>Up next</small><h2>${esc(p.name)}</h2><p class="muted small">${p.ex.map(esc).join(' · ')}</p>${btn('Start workout', 'start', 'full', `data-i="${n}"`)}</section>` : '';
    return `${hero}
      <div class="stats"><div><b>${weekCount()}</b><span>this week</span></div><div><b>${db.history.length}</b><span>workouts</span></div><div><b>${db.cardio.length}</b><span>cardio</span></div></div>
      ${db.note ? `<section class="card note">${esc(db.note)}</section>` : ''}
      ${weightCard()}
      <h3>Recent</h3>${historyCards(newest(db.history).slice(0, 3))}`;
  },

  train() {
    const a = db.active;
    if (!a) return `<h2>Workouts</h2>${db.plans.map((p, i) => `<section class="card"><h3>${esc(p.name)}</h3><p class="muted small">${p.ex.map(esc).join(' · ')}</p>
      <div class="row">${btn('Start', 'start', '', `data-i="${i}"`)}${btn('Edit', 'editplan', 'ghost', `data-i="${i}"`)}</div></section>`).join('')}
      ${btn('New plan', 'editplan', 'ghost full', 'data-i="-1"')}${btn('Start an empty workout', 'start', 'ghost full', 'data-i="-1"')}`;
    return `<h2>${esc(a.name)}</h2>
      ${a.ex.map((e, i) => {
        const last = lastSets(e.name);
        return `<section class="card">
          <div class="cardhead"><h3>${esc(e.name)}</h3>${btn('✕', 'delex', 'icon', `data-i="${i}" aria-label="Remove ${esc(e.name)}"`)}</div>
          ${last.length ? `<p class="muted small">Last time: ${last.map(s => setText(s, e.name)).join(' · ')}</p>` : ''}
          <div class="row">${btn('▶ Video', 'video', 'ghost', `data-i="${i}" aria-expanded="false"`)}${btn('How to', 'detail', 'ghost', `data-name="${esc(e.name)}"`)}</div>
          <div class="videoslot" id="video-${i}"></div>
          <div id="sets-${i}">${setsHTML(i)}</div>
          ${btn('+ Add set', 'addset', 'ghost small', `data-i="${i}"`)}</section>`;
      }).join('') || '<p class="empty">Add your first exercise.</p>'}
      ${btn('+ Add exercise', 'addex', 'ghost full')}
      ${btn('Finish workout', 'finish', 'full')}
      ${btn('Discard workout', 'discard', 'danger full')}`;
  },

  library() {
    return `<h2>Exercises</h2>
      <input id="libsearch" type="search" placeholder="Search ${EXERCISES.length} exercises" value="${esc(libQuery)}" aria-label="Search exercises">
      <div class="chips">${GROUPS.map(g => btn(g, 'group', g === libGroup ? 'chip on' : 'chip', `data-g="${g}"`)).join('')}</div>
      <div id="libresults">${exerciseRows(libGroup, libQuery, 'detail')}</div>`;
  },

  progress() {
    const names = [...new Set(db.history.flatMap(h => h.ex.map(e => e.name)))].filter(n => sessionsFor(n).length).sort();
    if (!names.includes(chartExercise)) chartExercise = names[0] || '';
    const strength = chartExercise ? sessionsFor(chartExercise).map(s => ({ date: s.date, v: Math.max(...s.sets.map(x => +(isBodyweight(chartExercise) ? x.reps : x.kg) || 0)) })) : [];
    return `<h2>Progress</h2>
      <section class="card"><h3>Body weight (kg)</h3>${chart(db.weights.map(w => ({ date: w.date, v: w.kg })))}${btn('Log weight', 'weight', 'ghost')}
        ${db.weights.length ? `<details><summary class="link small">Edit entries</summary>${newest(db.weights).map(({ h, i }) => logRow(`${h.kg} kg`, h.date, 'weights', i)).join('')}</details>` : ''}</section>
      <section class="card"><h3>Strength</h3>${names.length ? `<select id="chartex" aria-label="Exercise">${names.map(n => `<option ${n === chartExercise ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
        <p class="muted small">Best ${isTimed(chartExercise) ? 'seconds' : isBodyweight(chartExercise) ? 'reps' : 'weight (kg)'} per session</p>${chart(strength)}` : '<p class="muted">Finish a workout to see your strength chart.</p>'}</section>
      ${names.length ? `<section class="card"><h3>Personal records</h3>${names.map(n => `<div class="logrow"><span>${esc(n)}</span><b class="gold">${setText(bestSet(n), n)}</b></div>`).join('')}</section>` : ''}
      <h3>All workouts</h3>${historyCards(newest(db.history))}`;
  },

  more() {
    return `<h2>More</h2>
      <section class="card"><h3>Cardio</h3>
        <p class="muted small">Easy treadmill session: 5 min warm-up, 20 min comfortable jog or walk, 5 min cool-down. Stop if anything hurts.</p>
        <form data-form="cardio"><label>Activity<input name="type" value="Treadmill" required></label>
          <div class="row"><label>Minutes<input name="min" type="number" inputmode="decimal" min="1" step="any" required></label>
          <label>Distance (km)<input name="km" type="number" inputmode="decimal" min="0" step="any" required></label></div>
          <button>Save cardio</button></form>
        ${newest(db.cardio).slice(0, 10).map(({ h, i }) => logRow(`${esc(h.type)} · ${h.min} min · ${h.km} km`, h.date, 'cardio', i)).join('')}</section>
      <section class="card"><h3>Nutrition</h3>
        <form data-form="food"><div class="row"><label>Calories<input name="cal" type="number" inputmode="numeric" min="0" required></label>
          <label>Protein (g)<input name="protein" type="number" inputmode="numeric" min="0" required></label></div><button>Save entry</button></form>
        ${newest(db.food).slice(0, 7).map(({ h, i }) => logRow(`${h.cal} kcal · ${h.protein} g protein`, h.date, 'food', i)).join('')}</section>
      <section class="card"><h3>Settings</h3>
        <form data-form="settings"><label>Rest timer (seconds, 0 turns it off)<input name="rest" type="number" inputmode="numeric" min="0" max="600" value="${db.rest}" required></label>
          <label>My reminder (shown on Home)<input name="note" value="${esc(db.note)}" placeholder="e.g. warm up shoulders first"></label><button>Save settings</button></form></section>
      <section class="card"><h3>Backup</h3><p class="muted small">Your data is stored only in this browser. Clearing website data erases it, so export a backup now and then.</p>
        ${btn('Export backup', 'export', 'full')}<label>Restore a backup (replaces current data)<input type="file" id="import" accept="application/json,.json"></label></section>`;
  }
};

const logRow = (label, date, list, i) => `<div class="logrow"><span>${label}<small class="muted"> ${fmt(date)}</small></span>${btn('✕', 'del', 'icon', `data-list="${list}" data-i="${i}" aria-label="Delete entry"`)}</div>`;

function setsHTML(i) {
  const e = db.active.ex[i], timed = isTimed(e.name);
  return `<div class="set head"><span>Set</span><span>${timed ? '' : isBodyweight(e.name) ? '+ kg' : 'kg'}</span><span>${timed ? 'seconds' : 'reps'}</span><span></span><span></span></div>` +
    e.sets.map((s, j) => `<div class="set ${s.done ? 'done' : ''}"><span>${j + 1}</span>
      ${timed ? '<span></span>' : `<input type="number" inputmode="decimal" min="0" step="any" value="${s.kg}" data-set="${i},${j},kg" aria-label="Set ${j + 1} weight">`}
      <input type="number" inputmode="numeric" min="1" step="1" value="${s.reps}" data-set="${i},${j},reps" aria-label="Set ${j + 1} ${timed ? 'seconds' : 'reps'}">
      ${btn('✓', 'done', 'tick', `data-i="${i}" data-j="${j}" aria-pressed="${s.done}" aria-label="Complete set ${j + 1}"`)}
      ${btn('✕', 'delset', 'icon', `data-i="${i}" data-j="${j}" aria-label="Delete set ${j + 1}"`)}</div>`).join('');
}

function exerciseRows(group, query, action) {
  const q = query.trim().toLowerCase();
  return EXERCISES.filter(e => (group === 'All' || e.group === group) && `${e.name} ${e.group} ${e.equipment} ${e.muscles.join(' ')}`.toLowerCase().includes(q))
    .map(e => btn(`<span><b>${esc(e.name)}</b><small>${esc(e.group)} · ${esc(e.equipment)}</small></span><em>${e.video ? '▶' : ''}</em>`, action, 'exrow', `data-name="${esc(e.name)}"`)).join('')
    || '<p class="empty">No matching exercises.</p>';
}

function chart(points) {
  if (!points.length) return '<p class="muted">Nothing logged yet.</p>';
  const v = points.map(p => p.v), min = Math.min(...v), max = Math.max(...v), span = (max - min) || 1;
  const xy = points.map((p, i) => [points.length === 1 ? 160 : 36 + i * 272 / (points.length - 1), max === min ? 60 : 100 - (p.v - min) * 80 / span]);
  return `<svg class="chart" viewBox="0 0 320 132" role="img" aria-label="Chart from ${v[0]} to ${v.at(-1)}">
    <text x="0" y="24">${round(max)}</text>${max !== min ? `<text x="0" y="104">${round(min)}</text>` : ''}
    <polyline points="${xy.join(' ')}"/>${xy.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5"/>`).join('')}
    <text x="36" y="128">${fmt(points[0].date)}</text><text x="308" y="128" text-anchor="end">${points.length > 1 ? fmt(points.at(-1).date) : ''}</text></svg>`;
}

function render() {
  $('#main').innerHTML = PAGES[page]();
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === page));
  keepAwake();
}
function go(tab) { page = tab; render(); scrollTo(0, 0); }

/* ---------- sheets (dialogs) ---------- */
const sheet = $('#sheet');
let onPick = null, draft = null;
function openSheet(title, body) {
  document.body.append($('#toast'));
  sheet.innerHTML = `<div class="cardhead"><h2>${esc(title)}</h2>${btn('✕', 'close', 'icon', 'aria-label="Close"')}</div>${body}`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
const closeSheet = () => { document.body.append($('#toast')); sheet.close(); };
sheet.addEventListener('close', () => { document.body.append($('#toast')); sheet.innerHTML = ''; onPick = null; draft = null; });

// Closing the exercise picker from the plan editor goes back to the editor, not away from it.
function dismiss() { if (draft && onPick) { onPick = null; showPlanEditor(); } else closeSheet(); }
sheet.addEventListener('cancel', e => { e.preventDefault(); dismiss(); });
function showDetail(name) {
  const e = info(name), best = bestSet(name);
  openSheet(name, `${videoHTML(name)}
    ${e ? `<p class="gold small">${esc(e.group)} · ${esc(e.equipment)} · ${esc(e.level)}</p>${e.muscles.length ? `<p class="muted small">Works: ${e.muscles.map(esc).join(', ')}</p>` : ''}` : ''}
    ${cuesHTML(name)}${best ? `<p>Your best: <b class="gold">${setText(best, name)}</b></p>` : ''}
    <p class="small">${ytLink(name)} for longer tutorials</p>`);
}

function showPicker(callback) {
  openSheet('Add exercise', `<input id="picksearch" type="search" placeholder="Search by name, muscle or equipment" aria-label="Search exercises">
    <div id="pickresults">${exerciseRows('All', '', 'pick')}</div>
    <form data-form="custom"><label>Not listed? Add your own<input name="name" required maxlength="60"></label><button>Add custom exercise</button></form>`);
  onPick = callback;
}

function showPlanEditor() {
  openSheet(draft.index < 0 ? 'New plan' : 'Edit plan', `<label>Plan name<input id="planname" value="${esc(draft.name)}" maxlength="40"></label>
    ${draft.ex.map((n, i) => `<div class="logrow"><span>${esc(n)}</span><span class="nowrap">${btn('↑', 'up', 'icon', `data-i="${i}" aria-label="Move up"`)}${btn('✕', 'planremove', 'icon', `data-i="${i}" aria-label="Remove"`)}</span></div>`).join('') || '<p class="muted">No exercises yet.</p>'}
    ${btn('+ Add exercise', 'planadd', 'ghost full')}${btn('Save plan', 'plansave', 'full')}
    ${draft.index >= 0 ? btn('Delete plan', 'plandelete', 'danger full') : ''}`);
}

function askWeight(kind) {
  const value = kind === 'goal' ? db.goal : db.weights.at(-1)?.kg;
  openSheet(kind === 'goal' ? 'Weight goal' : 'Log weight', `<form data-form="${kind}">
    ${kind === 'goal' ? `<label>Starting weight (kg)<input name="start" type="number" inputmode="decimal" min="1" step="any" value="${db.start ?? ''}" required></label>` : ''}
    <label>${kind === 'goal' ? 'Target weight' : "Today's weight"} (kg)<input name="kg" type="number" inputmode="decimal" min="1" step="any" value="${value ?? ''}" required></label>
    <button>Save</button></form>`);
}

/* ---------- workout ---------- */
function newExercise(name) {
  const last = lastSets(name);
  const sets = (last.length ? last : [{}, {}, {}]).map(s => ({ kg: s.kg ?? '', reps: s.reps ?? '', done: false }));
  return { name, sets };
}
function start(i) {
  if (db.active && !confirm('Replace the workout in progress?')) return;
  const p = db.plans[i];
  db.active = { name: p?.name || 'Workout', date: now(), ex: (p?.ex || []).map(newExercise) };
  save(); go('train');
}
function finish() {
  const all = db.active.ex.flatMap(e => e.sets), done = all.filter(s => s.done).length;
  if (!done) return toast('Tick at least one set first');
  if (done < all.length && !confirm(`Unticked sets (${all.length - done}) won't be saved. Finish?`)) return;
  db.history.push({ name: db.active.name, date: now(), ex: db.active.ex.map(e => ({ name: e.name, sets: e.sets.filter(s => s.done) })).filter(e => e.sets.length) });
  db.active = null; stopRest(); save(); go('home'); toast(`Workout saved: ${plural(done, 'set')}`);
}

/* ---------- rest timer ---------- */
let restEnd = 0, audio;
try { restEnd = Number(localStorage.getItem(REST_KEY)) || 0; } catch {}
function setRest(t) { restEnd = t; try { localStorage.setItem(REST_KEY, t); } catch {} tickRest(); }
const startRest = () => { if (db.rest > 0) setRest(Date.now() + db.rest * 1000); };
const stopRest = () => setRest(0);
function tickRest() {
  const left = Math.ceil((restEnd - Date.now()) / 1000);
  $('#rest').hidden = left <= 0;
  if (left > 0) $('#resttime').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  else if (restEnd) {
    const fresh = left > -5;
    restEnd = 0; try { localStorage.removeItem(REST_KEY); } catch {}
    if (fresh) { toast('Rest over. Next set!'); beep(); navigator.vibrate?.(300); }
  }
}
function beep() {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = 880; g.gain.value = 0.2; o.connect(g).connect(audio.destination);
  o.start(); o.stop(audio.currentTime + 0.35);
}
setInterval(tickRest, 250);

// Keep the screen on while a workout is open.
let lock = null, locking = false;
async function keepAwake() {
  const want = page === 'train' && db.active && document.visibilityState === 'visible';
  try {
    if (want && !lock && !locking && navigator.wakeLock) {
      locking = true;
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } else if (!want && lock) await lock.release();
  } catch {} finally { locking = false; }
}
document.addEventListener('visibilitychange', keepAwake);

/* ---------- events ---------- */
const ACTIONS = {
  tab: d => go(d.tab),
  close: () => dismiss(),
  start: d => start(+d.i),
  detail: d => showDetail(d.name),
  group: d => { libGroup = d.g; render(); },
  weight: () => askWeight('weight'),
  goal: () => askWeight('goal'),
  video: (d, b) => {
    const slot = $(`#video-${d.i}`), open = !slot.childElementCount;
    slot.innerHTML = open ? videoHTML(db.active.ex[d.i].name) : '';
    b.textContent = open ? 'Hide video' : '▶ Video';
    b.setAttribute('aria-expanded', open);
  },
  done: d => {
    const e = db.active.ex[d.i], s = e.sets[d.j];
    if (!s.done) {
      if (!(+s.reps >= 1)) return toast(isTimed(e.name) ? 'Enter the seconds first' : 'Enter your reps first');
      if (s.kg === '' && !isBodyweight(e.name)) return toast('Enter the weight first');
      try { audio ||= new AudioContext(); audio.resume(); } catch {}
    }
    s.done = !s.done; if (s.done) startRest();
    save(); $(`#sets-${d.i}`).innerHTML = setsHTML(+d.i);
  },
  addset: d => {
    const sets = db.active.ex[d.i].sets, prev = sets.at(-1);
    sets.push({ kg: prev?.kg ?? '', reps: prev?.reps ?? '', done: false });
    save(); $(`#sets-${d.i}`).innerHTML = setsHTML(+d.i);
  },
  delset: d => { db.active.ex[d.i].sets.splice(d.j, 1); save(); $(`#sets-${d.i}`).innerHTML = setsHTML(+d.i); },
  delex: d => { if (confirm('Remove this exercise?')) { db.active.ex.splice(d.i, 1); save(); render(); } },
  addex: () => showPicker(name => { db.active.ex.push(newExercise(name)); save(); closeSheet(); render(); }),
  pick: d => onPick?.(d.name),
  finish,
  discard: () => { if (confirm('Discard this workout?')) { db.active = null; stopRest(); save(); render(); } },
  editplan: d => {
    const p = db.plans[d.i];
    draft = { index: +d.i, name: p?.name || '', ex: [...(p?.ex || [])] };
    showPlanEditor();
  },
  planadd: () => showPicker(name => { draft.ex.push(name); onPick = null; showPlanEditor(); }),
  up: d => { const i = +d.i; if (i) [draft.ex[i - 1], draft.ex[i]] = [draft.ex[i], draft.ex[i - 1]]; showPlanEditor(); },
  planremove: d => { draft.ex.splice(d.i, 1); showPlanEditor(); },
  plansave: () => {
    if (!draft.name.trim() || !draft.ex.length) return toast('Add a name and at least one exercise');
    const plan = { name: draft.name.trim(), ex: draft.ex };
    if (draft.index < 0) db.plans.push(plan); else db.plans[draft.index] = plan;
    save(); closeSheet(); render();
  },
  plandelete: () => { if (confirm('Delete this plan? Your history stays.')) { db.plans.splice(draft.index, 1); save(); closeSheet(); render(); } },
  del: d => { if (confirm('Delete this entry?')) { db[d.list].splice(d.i, 1); save(); render(); } },
  restmore: () => setRest(restEnd + 15000),
  restskip: stopRest,
  export: () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `atlas-backup-${new Date().toLocaleDateString('en-CA')}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
};

const FORMS = {
  weight: f => { db.weights.push({ kg: +f.kg, date: now() }); },
  goal: f => { db.start = +f.start; db.goal = +f.kg; },
  cardio: f => { db.cardio.push({ type: f.type.trim(), min: +f.min, km: +f.km, date: now() }); },
  food: f => { db.food.push({ cal: +f.cal, protein: +f.protein, date: now() }); },
  settings: f => { db.rest = +f.rest; db.note = f.note.trim(); }
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b) ACTIONS[b.dataset.a]?.(b.dataset, b);
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const kind = e.target.dataset.form, f = Object.fromEntries(new FormData(e.target));
  if (kind === 'custom') { const n = f.name.trim(); if (n) onPick?.(n); return; }
  FORMS[kind](f); save(); if (sheet.open) closeSheet(); render(); toast('Saved');
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.set && db.active) {
    const [i, j, k] = t.dataset.set.split(',');
    db.active.ex[i].sets[j][k] = num(t.value, ''); save();
  } else if (t.id === 'libsearch') { libQuery = t.value; $('#libresults').innerHTML = exerciseRows(libGroup, libQuery, 'detail'); }
  else if (t.id === 'picksearch') $('#pickresults').innerHTML = exerciseRows('All', t.value, 'pick');
  else if (t.id === 'planname') draft.name = t.value;
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'chartex') { chartExercise = t.value; render(); }
  if (t.id !== 'import' || !t.files[0]) return;
  try {
    const d = JSON.parse(await t.files[0].text());
    if (!['plans', 'history', 'weights', 'cardio', 'food'].every(k => Array.isArray(d[k]))) throw Error();
    if (confirm('Replace all current data with this backup?')) { db = clean(d); save(); render(); toast('Backup restored'); }
  } catch { toast("That file isn't an Atlas backup"); }
  t.value = '';
});

render();
tickRest();
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
