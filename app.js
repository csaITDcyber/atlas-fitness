// Atlas Fitness. All data stays on this device (localStorage).
const KEY = 'atlas-fitness-v1';        // unchanged, so history carries over from earlier versions
const REST_KEY = 'atlas-rest-end';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BY_NAME = new Map(EXERCISES.map(e => [e.name, e]));
const GROUPS = ['All', 'Favorites', 'Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Glutes', 'Core', 'Mobility', 'Cardio'];
const DEFAULT_PLANS = [
  { name: 'Chest & Arms', ex: ['Bench press', 'Chest press', 'Incline dumbbell press', 'Biceps curl', 'Triceps pushdown'] },
  { name: 'Legs', ex: ['Leg press', 'Leg curl', 'Leg extension', 'Calf raise'] },
  { name: 'Back & Shoulders', ex: ['Lat pulldown', 'Dumbbell row', 'Lateral raise', 'Reverse fly'] },
  { name: 'Full Body', ex: ['Goblet squat', 'Chest press', 'Lat pulldown', 'Biceps curl'] }
];
const TEMPLATES = [
  { name: 'Push', ex: ['Bench press', 'Incline dumbbell press', 'Lateral raise', 'Triceps pushdown', 'Cable fly'] },
  { name: 'Pull', ex: ['Lat pulldown', 'Dumbbell row', 'Face pull', 'Biceps curl', 'Hammer curl'] },
  { name: 'Lower body', ex: ['Leg press', 'Romanian deadlift', 'Leg extension', 'Leg curl', 'Calf raise'] },
  { name: 'Core', ex: ['Dead bug', 'Cable crunch', 'Plank'] }
];

const ICONS = {
  home: '<path d="M3 11 12 3.5 21 11"/><path d="M5.5 9.5V20h13V9.5"/>',
  dumbbell: '<path d="M6.5 6v12M17.5 6v12M3 9v6M21 9v6M6.5 12h11"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  chart: '<path d="M4 20V11M10 20V4M16 20v-7M22 20H2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  log: '<path d="M7 3.5h10a2 2 0 0 1 2 2v15H5v-15a2 2 0 0 1 2-2ZM9 9h6M9 13h6M9 17h3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  play: '<path d="M8 5.5v13l11-6.5Z" fill="currentColor"/>',
  star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8Z"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.1"/>'
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

/* ---------- storage ---------- */
const arr = a => Array.isArray(a) ? a : [];
const num = (v, d = null) => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v)) ? Number(v) : d;
const str = v => String(v ?? '');
const cleanSets = s => arr(s).map(x => ({ kg: num(x?.kg, ''), reps: num(x?.reps, ''), done: !!x?.done }));
const cleanSession = w => ({ name: str(w?.name), date: str(w?.date), sec: num(w?.sec, 0), ex: arr(w?.ex).map(e => ({ name: str(e?.name), sets: cleanSets(e?.sets) })) });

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
    target: Math.min(7, Math.max(1, num(d.target, 3))),
    theme: ['light', 'dark'].includes(d.theme) ? d.theme : 'auto',
    favs: arr(d.favs).map(str),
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
  catch { toast('Could not save. Export a backup in Settings.'); }
}

/* ---------- helpers ---------- */
const now = () => new Date().toISOString();
const fmt = d => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: x.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
const round = n => Math.round(n * 10) / 10;
const big = n => Math.round(n).toLocaleString();
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const clock = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? h + ':' + String(m).padStart(2, '0') : m}:${String(s % 60).padStart(2, '0')}`; };
const dayKey = d => new Date(d).toLocaleDateString('en-CA');
const info = name => BY_NAME.get(name);
const isTimed = name => name === 'Plank' || info(name)?.group === 'Mobility';
const isBodyweight = name => isTimed(name) || info(name)?.equipment === 'Bodyweight';
const ytLink = name => `<a target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(name + ' proper form')}">Search YouTube</a>`;
const btn = (label, a, cls = '', extra = '') => `<button type="button" class="${cls}" data-a="${a}" ${extra}>${label}</button>`;
let toastTimer;
function toast(t) {
  const el = $('#toast'); (document.querySelector('dialog[open]') || document.body).append(el); el.textContent = t; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

const doneSets = h => h.ex.flatMap(e => e.sets.filter(s => s.done));
const volume = h => h.ex.reduce((n, e) => n + (isTimed(e.name) ? 0 : e.sets.reduce((m, s) => m + (s.done ? (+s.kg || 0) * (+s.reps || 0) : 0), 0)), 0);
function sessionsFor(name) {
  return db.history.map(h => ({ date: h.date, sets: h.ex.filter(e => e.name === name).flatMap(e => e.sets.filter(s => s.done)) }))
    .filter(x => x.sets.length);
}
const lastSets = name => sessionsFor(name).at(-1)?.sets || [];
const setText = (s, name) => isTimed(name) ? `${s.reps} s` : `${s.kg || 0} kg × ${s.reps}`;
const beats = (s, b) => +s.kg > +b.kg || (+s.kg === +b.kg && +s.reps > +b.reps);
const bestSet = name => sessionsFor(name).flatMap(x => x.sets).reduce((b, s) => !b || beats(s, b) ? s : b, null);
// Epley estimate of a one-rep max; only meaningful for lower rep counts.
const oneRM = name => Math.max(0, ...sessionsFor(name).flatMap(x => x.sets).filter(s => +s.kg > 0 && +s.reps <= 12).map(s => +s.reps === 1 ? +s.kg : s.kg * (1 + s.reps / 30)));
const trainedNames = () => [...new Set(db.history.flatMap(h => h.ex.map(e => e.name)))].filter(n => sessionsFor(n).length).sort();

const weekStart = (offset = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7 + offset * 7); return d; };
const inWeek = offset => db.history.filter(h => { const t = new Date(h.date); return t >= weekStart(offset) && t < weekStart(offset + 1); });
function streak() { // consecutive weeks with at least one workout
  let n = 0;
  for (let w = inWeek(0).length ? 0 : -1; inWeek(w).length; w--) n++;
  return n;
}
function nextPlanIndex() {
  const i = db.plans.findIndex(p => p.name === db.history.at(-1)?.name);
  return db.plans.length ? (i + 1) % db.plans.length : -1;
}

/* ---------- artwork and video ---------- */
function thumb(name, cls = 'thumb') {
  const e = info(name), i = e?.video ? THUMBS.files.indexOf(e.video) : -1;
  if (i < 0) return `<span class="${cls} noimg">${icon('dumbbell')}</span>`;
  const x = (i % THUMBS.cols) * 320, y = Math.floor(i / THUMBS.cols) * 180;
  return `<svg class="${cls}" viewBox="${x} ${y} 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="thumbs.webp" width="${THUMBS.width}" height="${THUMBS.height}"/></svg>`;
}
function videoHTML(name) {
  const e = info(name);
  if (!e?.video) return `<p class="sub">No built-in video for this one. ${ytLink(name)}</p>`;
  return `<video src="${VIDEO_BASE + e.video}" autoplay muted loop playsinline controls preload="metadata" aria-label="${esc(name)} demonstration"></video>
    ${e.note ? `<p class="sub">${esc(e.note)}</p>` : ''}`;
}
document.addEventListener('error', e => {
  if (e.target.tagName !== 'VIDEO') return;
  const name = e.target.getAttribute('aria-label').replace(/ demonstration$/, '');
  e.target.outerHTML = `<p class="sub">The video couldn't load. Check your connection. ${ytLink(name)}</p>`;
}, true);

/* ---------- shared pieces ---------- */
let page = 'home', libGroup = 'All', libQuery = '', chartExercise = '', progTab = 'trends', logTab = 'cardio';
const newest = list => list.map((h, i) => ({ h, i })).reverse();
const largeTitle = (title, over = '', action = '') => `<header class="title"><div>${over ? `<small>${esc(over)}</small>` : ''}<h1>${esc(title)}</h1></div>${action}</header>`;
const segmented = (a, value, items) => `<div class="seg" role="tablist">${items.map(([k, l]) => btn(l, a, k === value ? 'on' : '', `data-k="${k}" role="tab" aria-selected="${k === value}"`)).join('')}</div>`;
const logRow = (label, date, list, i) => `<div class="row-item"><span>${label}<small>${fmt(date)}</small></span>${btn(icon('x'), 'del', 'icon', `data-list="${list}" data-i="${i}" aria-label="Delete entry"`)}</div>`;

function ring(value, target) {
  const C = 2 * Math.PI * 50, p = Math.min(1, value / target);
  return `<svg class="ring" viewBox="0 0 120 120" role="img" aria-label="${value} of ${target} workouts this week">
    <circle class="track" cx="60" cy="60" r="50"/><circle class="fill" cx="60" cy="60" r="50" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}" style="--c:${C}"${p ? '' : ' opacity="0"'}/>
    <text x="60" y="66">${value}<tspan>/${target}</tspan></text></svg>`;
}
function chart(points, unit = '') {
  if (!points.length) return '<p class="sub">Nothing logged yet.</p>';
  const v = points.map(p => p.v), min = Math.min(...v), max = Math.max(...v), span = (max - min) || 1;
  const xy = points.map((p, i) => [points.length === 1 ? 160 : 8 + i * 304 / (points.length - 1), max === min ? 62 : 100 - (p.v - min) * 72 / span]);
  const line = xy.map(p => p.join(',')).join(' ');
  return `<div class="chartnum">${round(v.at(-1))}<span> ${unit}</span></div><svg class="chart" viewBox="0 0 320 132" role="img" aria-label="Chart from ${v[0]} to ${v.at(-1)} ${unit}">
    <defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--tint)" stop-opacity=".35"/><stop offset="1" stop-color="var(--tint)" stop-opacity="0"/></linearGradient></defs>
    ${xy.length > 1 ? `<polygon points="${xy[0][0]},110 ${line} ${xy.at(-1)[0]},110" fill="url(#fade)"/>` : ''}
    <polyline points="${line}"/><circle cx="${xy.at(-1)[0]}" cy="${xy.at(-1)[1]}" r="4.5"/>
    <text x="8" y="128">${fmt(points[0].date)}</text><text x="312" y="128" text-anchor="end">${points.length > 1 ? fmt(points.at(-1).date) : ''}</text>
    <text x="312" y="12" text-anchor="end">High ${round(max)} · Low ${round(min)}</text></svg>`;
}
function weightCard() {
  const w = db.weights.at(-1)?.kg, { start, goal } = db;
  let body = `<p class="sub">Set a goal to see your progress.</p>`;
  if (start !== null && goal !== null) {
    const cur = w ?? start, pct = start === goal ? 100 : Math.max(0, Math.min(100, 100 * (start - cur) / (start - goal)));
    body = `<div class="chartnum">${cur}<span> kg · goal ${goal}</span></div><div class="bar"><i style="width:${pct}%"></i></div>
      <p class="sub">${round(Math.abs(start - cur))} kg ${cur <= start ? 'down' : 'up'} from ${start} kg · ${pct.toFixed(0)}% of the way</p>`;
  } else if (w !== undefined) body = `<div class="chartnum">${w}<span> kg</span></div>`;
  return `<section class="card"><h3>Body weight</h3>${body}<div class="pair">${btn('Log weight', 'weight', 'tinted')}${btn('Set goal', 'goal', 'gray')}</div></section>`;
}
function historyList(list) {
  return list.map(({ h, i }) => `<details class="card session"><summary><span><b>${esc(h.name)}</b><small>${fmt(h.date)} · ${plural(doneSets(h).length, 'set')} · ${big(volume(h))} kg${h.sec ? ' · ' + Math.max(1, Math.round(h.sec / 60)) + ' min' : ''}</small></span>${icon('chevron')}</summary>
    ${h.ex.map(e => { const d = e.sets.filter(s => s.done); return d.length ? `<p><b>${esc(e.name)}</b><br><span class="sub">${d.map(s => setText(s, e.name)).join(', ')}</span></p>` : ''; }).join('')}
    <div class="pair">${btn('Repeat', 'repeat', 'tinted', `data-i="${i}"`)}${btn('Delete', 'del', 'red', `data-list="history" data-i="${i}"`)}</div></details>`).join('')
    || '<p class="empty">No workouts yet. Your first one will show up here.</p>';
}

/* ---------- pages ---------- */
const PAGES = {
  home() {
    const n = nextPlanIndex(), p = db.plans[n], week = inWeek(0), trained = new Set(db.history.map(h => dayKey(h.date)));
    const days = [...Array(7)].map((_, i) => { const d = weekStart(); d.setDate(d.getDate() + i); const k = dayKey(d);
      return `<div class="day ${trained.has(k) ? 'hit' : ''} ${k === dayKey(new Date()) ? 'today' : ''}"><small>${d.toLocaleDateString(undefined, { weekday: 'narrow' })}</small><span>${d.getDate()}</span></div>`; }).join('');
    const hero = db.active
      ? `<section class="hero">${thumb(db.active.ex[0]?.name, 'art')}<div><small>In progress</small><h2>${esc(db.active.name)}</h2>${btn('Resume workout', 'tab', 'primary', 'data-tab="train"')}</div></section>`
      : p ? `<section class="hero">${thumb(p.ex[0], 'art')}<div><small>Up next</small><h2>${esc(p.name)}</h2><p>${plural(p.ex.length, 'exercise')}</p>${btn(icon('play') + ' Start workout', 'start', 'primary', `data-i="${n}"`)}</div></section>` : '';
    return `${largeTitle('Summary', new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }), btn(icon('gear'), 'settings', 'round', 'aria-label="Settings"'))}
      <section class="card activity">${ring(week.length, db.target)}<dl>
        <div><dt>Volume this week</dt><dd>${big(week.reduce((s, h) => s + volume(h), 0))} <span>kg</span></dd></div>
        <div><dt>Week streak</dt><dd>${streak()} <span>${streak() === 1 ? 'week' : 'weeks'}</span></dd></div></dl></section>
      <section class="card week">${days}</section>
      ${db.note ? `<section class="card note">${esc(db.note)}</section>` : ''}
      ${hero}${weightCard()}
      <h2 class="section">Recent</h2>${historyList(newest(db.history).slice(0, 3))}`;
  },

  train() {
    const a = db.active;
    if (!a) return `${largeTitle('Workouts', '', btn(icon('plus'), 'editplan', 'round', 'data-i="-1" aria-label="New plan"'))}
      <div class="plans">${db.plans.map((p, i) => `<section class="plan">
        <div class="collage">${p.ex.filter(n => info(n)?.video).slice(0, 3).map(n => thumb(n, 'art')).join('')}</div>
        <div class="planbody"><h3>${esc(p.name)}</h3><p class="sub">${p.ex.map(esc).join(' · ')}</p>
        <div class="pair">${btn('Start', 'start', 'primary', `data-i="${i}"`)}${btn('Edit', 'editplan', 'gray', `data-i="${i}"`)}</div></div></section>`).join('')}</div>
      ${btn('Start an empty workout', 'start', 'tinted full', 'data-i="-1"')}
      <h2 class="section">Ready-made plans</h2><div class="list">${TEMPLATES.map((t, i) => btn(`<span><b>${t.name}</b><small>${plural(t.ex.length, 'exercise')}</small></span>${icon('plus')}`, 'template', 'row-item', `data-i="${i}"`)).join('')}</div>`;
    return `<div class="livebar"><div><small>${esc(a.name)}</small><b id="elapsed">${clock((Date.now() - new Date(a.date)) / 1000)}</b></div><div id="livestats">${liveStats()}</div>${btn('Finish', 'finish', 'primary')}</div>
      ${a.ex.map((e, i) => `<section class="card exercise">
        <div class="exhead">${btn(thumb(e.name) + (info(e.name)?.video ? `<i>${icon('play')}</i>` : ''), 'video', 'media', `data-i="${i}" aria-label="Show video for ${esc(e.name)}" aria-expanded="false"`)}
          <h3>${esc(e.name)}</h3>${btn(icon('info'), 'detail', 'icon', `data-name="${esc(e.name)}" aria-label="How to"`)}${btn(icon('x'), 'delex', 'icon', `data-i="${i}" aria-label="Remove ${esc(e.name)}"`)}</div>
        <div id="video-${i}"></div>
        <div id="sets-${i}">${setsHTML(i)}</div>
        <div class="pair">${btn('Add set', 'addset', 'gray small', `data-i="${i}"`)}${btn('Remove set', 'delset', 'gray small', `data-i="${i}"`)}${info(e.name)?.equipment === 'Barbell' ? btn('Plates', 'plates', 'gray small', `data-i="${i}"`) : ''}</div></section>`).join('') || '<p class="empty">Add your first exercise.</p>'}
      ${btn(icon('plus') + ' Add exercise', 'addex', 'tinted full')}
      ${btn('Discard workout', 'discard', 'red full')}`;
  },

  library() {
    return `${largeTitle('Library', `${EXERCISES.length} exercises`)}
      <input id="libsearch" type="search" placeholder="Search" value="${esc(libQuery)}" aria-label="Search exercises">
      <div class="chips">${GROUPS.map(g => btn(g, 'group', g === libGroup ? 'on' : '', `data-g="${g}" aria-pressed="${g === libGroup}"`)).join('')}</div>
      <div id="libresults">${libraryGrid()}</div>`;
  },

  progress() {
    let body = '';
    if (progTab === 'trends') {
      const start = weekStart(-15), counts = {};
      db.history.forEach(h => { const k = dayKey(h.date); counts[k] = (counts[k] || 0) + doneSets(h).length; });
      const cells = [...Array(112)].map((_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); const c = counts[dayKey(d)] || 0;
        return `<i class="${d > new Date() ? 'future' : c ? 'l' + Math.min(3, Math.ceil(c / 8)) : ''}" title="${fmt(d)}: ${plural(c, 'set')}"></i>`; }).join('');
      const since = Date.now() - 30 * 864e5, groups = {};
      db.history.filter(h => new Date(h.date) >= since).forEach(h => h.ex.forEach(e => { const g = info(e.name)?.group || 'Other'; groups[g] = (groups[g] || 0) + e.sets.filter(s => s.done).length; }));
      const top = Math.max(1, ...Object.values(groups));
      const names = trainedNames();
      if (!names.includes(chartExercise)) chartExercise = names[0] || '';
      const bw = chartExercise && isBodyweight(chartExercise);
      const strength = chartExercise ? sessionsFor(chartExercise).map(s => ({ date: s.date, v: Math.max(...s.sets.map(x => +(bw ? x.reps : x.kg) || 0)) })) : [];
      body = `<section class="card"><h3>Last 16 weeks</h3><div class="heat">${cells}</div></section>
        <section class="card"><h3>Strength</h3>${names.length ? `<select id="chartex" aria-label="Exercise">${names.map(n => `<option ${n === chartExercise ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>${chart(strength, isTimed(chartExercise) ? 's' : bw ? 'reps' : 'kg')}` : '<p class="sub">Finish a workout to see this chart.</p>'}</section>
        <section class="card"><h3>Sets by muscle group, 30 days</h3>${Object.entries(groups).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(([g, n]) => `<div class="meter"><span>${g}</span><div class="bar"><i style="width:${100 * n / top}%"></i></div><b>${n}</b></div>`).join('') || '<p class="sub">No sets in the last 30 days.</p>'}</section>
        <section class="card"><h3>Body weight</h3>${chart(db.weights.map(w => ({ date: w.date, v: w.kg })), 'kg')}${btn('Log weight', 'weight', 'tinted full')}
          ${db.weights.length ? `<details><summary class="tint">Edit entries</summary>${newest(db.weights).map(({ h, i }) => logRow(`${h.kg} kg`, h.date, 'weights', i)).join('')}</details>` : ''}</section>`;
    } else if (progTab === 'records') {
      body = `<div class="list">${trainedNames().map(n => { const rm = isBodyweight(n) ? 0 : oneRM(n);
        return btn(`${thumb(n)}<span><b>${esc(n)}</b><small>${rm ? 'Est. 1-rep max ' + round(rm) + ' kg' : 'Best set'}</small></span><em>${setText(bestSet(n), n)}</em>`, 'detail', 'row-item', `data-name="${esc(n)}"`); }).join('')}</div>` || '';
      if (!trainedNames().length) body = '<p class="empty">Finish a workout to set your first record.</p>';
    } else body = historyList(newest(db.history));
    return `${largeTitle('Progress')}${segmented('progtab', progTab, [['trends', 'Trends'], ['records', 'Records'], ['history', 'History']])}${body}`;
  },

  log() {
    const today = db.food.filter(f => dayKey(f.date) === dayKey(new Date()));
    const body = logTab === 'cardio'
      ? `<section class="card"><form data-form="cardio"><label>Activity<input name="type" value="Treadmill" required></label>
          <div class="pair"><label>Minutes<input name="min" type="number" inputmode="decimal" min="1" step="any" required></label>
          <label>Distance (km)<input name="km" type="number" inputmode="decimal" min="0" step="any" required></label></div>
          <button class="primary full">Save cardio</button></form></section>
        <p class="footnote">Easy treadmill session: 5 min warm-up, 20 min comfortable jog or walk, 5 min cool-down. Stop if anything hurts.</p>
        <div class="list">${newest(db.cardio).slice(0, 20).map(({ h, i }) => logRow(`${esc(h.type)} · ${h.min} min · ${h.km} km`, h.date, 'cardio', i)).join('')}</div>`
      : `<section class="card"><h3>Today</h3><div class="chartnum">${big(today.reduce((s, f) => s + f.cal, 0))}<span> kcal · ${big(today.reduce((s, f) => s + f.protein, 0))} g protein</span></div>
          <form data-form="food"><div class="pair"><label>Calories<input name="cal" type="number" inputmode="numeric" min="0" required></label>
          <label>Protein (g)<input name="protein" type="number" inputmode="numeric" min="0" required></label></div><button class="primary full">Save entry</button></form></section>
        <div class="list">${newest(db.food).slice(0, 20).map(({ h, i }) => logRow(`${h.cal} kcal · ${h.protein} g protein`, h.date, 'food', i)).join('')}</div>`;
    return `${largeTitle('Log')}${segmented('logtab', logTab, [['cardio', 'Cardio'], ['food', 'Nutrition']])}${body}`;
  }
};

function libraryGrid() {
  const q = libQuery.trim().toLowerCase();
  const list = EXERCISES.filter(e => (libGroup === 'All' || (libGroup === 'Favorites' ? db.favs.includes(e.name) : e.group === libGroup)) && matches(e, q));
  return list.length ? `<div class="grid">${list.map(e => btn(`${thumb(e.name, 'art')}<b>${esc(e.name)}</b><small>${esc(e.equipment)}</small>`, 'detail', 'tile', `data-name="${esc(e.name)}"`)).join('')}</div>`
    : `<p class="empty">${libGroup === 'Favorites' && !q ? 'Tap the star on any exercise to keep it here.' : 'No matching exercises.'}</p>`;
}
const matches = (e, q) => `${e.name} ${e.group} ${e.equipment} ${e.muscles.join(' ')}`.toLowerCase().includes(q);
function pickRows(query) {
  const q = query.trim().toLowerCase(), fav = e => db.favs.includes(e.name) ? 0 : 1;
  return EXERCISES.filter(e => matches(e, q)).sort((a, b) => fav(a) - fav(b))
    .map(e => btn(`${thumb(e.name)}<span><b>${esc(e.name)}</b><small>${esc(e.group)} · ${esc(e.equipment)}</small></span>${icon('plus')}`, 'pick', 'row-item', `data-name="${esc(e.name)}"`)).join('') || '<p class="empty">No matching exercises.</p>';
}

function setsHTML(i) {
  const e = db.active.ex[i], timed = isTimed(e.name), last = lastSets(e.name);
  return `<div class="set head"><span>Set</span><span>Previous</span><span>${timed ? '' : isBodyweight(e.name) ? '+kg' : 'kg'}</span><span>${timed ? 'Secs' : 'Reps'}</span><span></span></div>` +
    e.sets.map((s, j) => `<div class="set ${s.done ? 'done' : ''}"><span>${j + 1}</span><span class="prev">${last[j] ? setText(last[j], e.name) : '–'}</span>
      ${timed ? '<span></span>' : `<input type="number" inputmode="decimal" min="0" step="any" value="${s.kg}" data-set="${i},${j},kg" aria-label="Set ${j + 1} weight">`}
      <input type="number" inputmode="numeric" min="1" step="1" value="${s.reps}" data-set="${i},${j},reps" aria-label="Set ${j + 1} ${timed ? 'seconds' : 'reps'}">
      ${btn(icon('check'), 'done', 'tick', `data-i="${i}" data-j="${j}" aria-pressed="${s.done}" aria-label="Complete set ${j + 1}"`)}</div>`).join('');
}
function liveStats() {
  const all = db.active.ex.flatMap(e => e.sets), done = all.filter(s => s.done).length;
  return `<small>${done}/${all.length} sets · ${big(volume(db.active))} kg</small><div class="bar"><i style="width:${all.length ? 100 * done / all.length : 0}%"></i></div>`;
}
function refreshSets(i) { $(`#sets-${i}`).innerHTML = setsHTML(i); $('#livestats').innerHTML = liveStats(); }

function applyTheme() {
  const t = db.theme;
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  const light = t === 'light' || (t === 'auto' && matchMedia('(prefers-color-scheme: light)').matches);
  $('meta[name=theme-color]').content = light ? '#f2f2f7' : '#000000';
}
function render() {
  $('#main').innerHTML = PAGES[page]();
  document.querySelectorAll('#nav button').forEach(b => { const on = b.dataset.tab === page; b.classList.toggle('active', on); b.toggleAttribute('aria-current', on); });
  keepAwake();
}
function go(tab) {
  page = tab; render(); scrollTo(0, 0);
  const m = $('#main'); m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter');
}

/* ---------- sheets ---------- */
const sheet = $('#sheet');
let onPick = null, draft = null;
function openSheet(title, body) {
  document.body.append($('#toast'));
  sheet.innerHTML = `<div class="grabber"></div><div class="sheethead"><h2>${esc(title)}</h2>${btn(icon('x'), 'close', 'round', 'aria-label="Close"')}</div>${body}`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
const closeSheet = () => { document.body.append($('#toast')); sheet.close(); };
sheet.addEventListener('close', () => { document.body.append($('#toast')); sheet.innerHTML = ''; onPick = null; draft = null; });
// Closing the exercise picker from the plan editor returns to the editor.
function dismiss() { if (draft && onPick) { onPick = null; showPlanEditor(); } else closeSheet(); }
sheet.addEventListener('cancel', e => { e.preventDefault(); dismiss(); });
sheet.addEventListener('click', e => { if (e.target === sheet && e.offsetY < 0) dismiss(); }); // tap outside

const favButton = name => btn(icon('star') + (db.favs.includes(name) ? ' Favorited' : ' Favorite'), 'fav', db.favs.includes(name) ? 'tinted full starred' : 'gray full', `data-name="${esc(name)}"`);
function showDetail(name) {
  const e = info(name), best = bestSet(name);
  openSheet(name, `${videoHTML(name)}
    ${e ? `<div class="tags">${[e.group, e.equipment, e.level].map(t => `<span>${esc(t)}</span>`).join('')}</div>${e.muscles.length ? `<p class="sub">Works ${e.muscles.map(esc).join(', ')}</p>` : ''}<ol class="cues">${e.cues.map(c => `<li>${esc(c)}</li>`).join('')}</ol>` : ''}
    ${best ? `<section class="card"><h3>Your best</h3><div class="chartnum">${setText(best, name)}</div></section>` : ''}
    <div id="favwrap">${favButton(name)}</div><p class="footnote">${ytLink(name)} for longer tutorials</p>`);
}
function showPicker(callback) {
  openSheet('Add exercise', `<input id="picksearch" type="search" placeholder="Search name, muscle or equipment" aria-label="Search exercises">
    <div class="list" id="pickresults">${pickRows('')}</div>
    <form data-form="custom"><label>Not listed? Add your own<input name="name" required maxlength="60"></label><button class="tinted full">Add custom exercise</button></form>`);
  onPick = callback;
}
function showPlanEditor() {
  openSheet(draft.index < 0 ? 'New plan' : 'Edit plan', `<label>Plan name<input id="planname" value="${esc(draft.name)}" maxlength="40"></label>
    <div class="list">${draft.ex.map((n, i) => `<div class="row-item">${thumb(n)}<span>${esc(n)}</span>${btn(icon('up'), 'up', 'icon', `data-i="${i}" aria-label="Move up"`)}${btn(icon('x'), 'planremove', 'icon', `data-i="${i}" aria-label="Remove"`)}</div>`).join('')}</div>
    ${btn(icon('plus') + ' Add exercise', 'planadd', 'tinted full')}${btn('Save plan', 'plansave', 'primary full')}
    ${draft.index >= 0 ? btn('Delete plan', 'plandelete', 'red full') : ''}`);
}
function showSettings() {
  openSheet('Settings', `<form data-form="settings">
      <label>Workouts per week (ring goal)<input name="target" type="number" inputmode="numeric" min="1" max="7" value="${db.target}" required></label>
      <label>Rest timer in seconds (0 turns it off)<input name="rest" type="number" inputmode="numeric" min="0" max="600" value="${db.rest}" required></label>
      <label>Appearance<select name="theme">${[['auto', 'Match device'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<option value="${v}" ${db.theme === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>My reminder (shown on Summary)<input name="note" value="${esc(db.note)}" placeholder="e.g. warm up shoulders first"></label>
      <button class="primary full">Save</button></form>
    <section class="card"><h3>Backup</h3><p class="sub">Your data lives only in this browser. Clearing website data erases it, so export a backup now and then.</p>
      ${btn('Export backup', 'export', 'tinted full')}<label>Restore a backup (replaces current data)<input type="file" id="import" accept="application/json,.json"></label></section>`);
}
function askWeight(kind) {
  const value = kind === 'goal' ? db.goal : db.weights.at(-1)?.kg;
  openSheet(kind === 'goal' ? 'Weight goal' : 'Log weight', `<form data-form="${kind}">
    ${kind === 'goal' ? `<label>Starting weight (kg)<input name="start" type="number" inputmode="decimal" min="1" step="any" value="${db.start ?? ''}" required></label>` : ''}
    <label>${kind === 'goal' ? 'Target weight' : "Today's weight"} (kg)<input name="kg" type="number" inputmode="decimal" min="1" step="any" value="${value ?? ''}" required></label>
    <button class="primary full">Save</button></form>`);
}
// Which plates go on each side of the bar.
function plateResult(total, bar) {
  let side = (total - bar) / 2;
  if (!(side >= 0)) return '<p class="sub">Enter a total that is at least the bar weight.</p>';
  const used = [];
  for (const p of [25, 20, 15, 10, 5, 2.5, 1.25]) while (side >= p - 1e-9) { used.push(p); side -= p; }
  return `<div class="plates"><em></em>${used.map(p => `<b style="--h:${40 + p * 3}px">${p}</b>`).join('')}</div>
    <p class="sub">${used.length ? 'Each side: ' + used.join(' + ') + ' kg' : 'Just the bar'}${side > 0.01 ? ` · ${round(side * 2)} kg can't be made with these plates` : ''}</p>`;
}
function showPlates(i) {
  const s = db.active.ex[i].sets, kg = (s.find(x => !x.done) || s.at(-1))?.kg || 60;
  openSheet('Plate calculator', `<div class="pair"><label>Total (kg)<input id="ptotal" type="number" inputmode="decimal" step="any" value="${kg}"></label>
    <label>Bar (kg)<input id="pbar" type="number" inputmode="decimal" step="any" value="20"></label></div><div id="presult">${plateResult(+kg, 20)}</div>`);
}

/* ---------- workout ---------- */
function newExercise(name) {
  const last = lastSets(name);
  return { name, sets: (last.length ? last : [{}, {}, {}]).map(s => ({ kg: s.kg ?? '', reps: s.reps ?? '', done: false })) };
}
function begin(name, exercises) {
  if (db.active && !confirm('Replace the workout in progress?')) return;
  db.active = { name, date: now(), sec: 0, ex: exercises.map(newExercise) };
  save(); go('train');
}
function finish() {
  const all = db.active.ex.flatMap(e => e.sets), done = all.filter(s => s.done).length;
  if (!done) return toast('Tick at least one set first');
  if (done < all.length && !confirm(`Unticked sets (${all.length - done}) won't be saved. Finish?`)) return;
  const sec = Math.round((Date.now() - new Date(db.active.date)) / 1000);
  const session = { name: db.active.name, date: now(), sec: sec < 6 * 3600 ? sec : 0, ex: db.active.ex.map(e => ({ name: e.name, sets: e.sets.filter(s => s.done) })).filter(e => e.sets.length) };
  const records = session.ex.flatMap(e => {
    const old = bestSet(e.name), top = e.sets.reduce((b, s) => !b || beats(s, b) ? s : b, null);
    return old && beats(top, old) ? [`${e.name}: ${setText(top, e.name)}`] : [];
  });
  db.history.push(session); db.active = null; stopRest(); save(); go('home');
  openSheet('Workout complete', `<div class="trophy">${icon('check')}</div><p class="center sub">${esc(session.name)}</p>
    <div class="stats"><div><b>${session.sec ? Math.max(1, Math.round(session.sec / 60)) : '–'}</b><span>minutes</span></div><div><b>${done}</b><span>${done === 1 ? 'set' : 'sets'}</span></div><div><b>${big(volume(session))}</b><span>kg lifted</span></div></div>
    ${records.length ? `<section class="card"><h3>New records</h3>${[...new Set(records)].map(r => `<p>${esc(r)}</p>`).join('')}</section>` : ''}
    ${btn('Done', 'close', 'primary full')}`);
  celebrate();
}
function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div'); box.className = 'confetti';
  box.innerHTML = [...Array(40)].map((_, i) => `<i style="left:${Math.random() * 100}%;animation-delay:${Math.random() * .4}s;background:hsl(${[42, 16, 140, 205][i % 4]} 80% 60%)"></i>`).join('');
  (sheet.open ? sheet : document.body).append(box); setTimeout(() => box.remove(), 2600);
}

/* ---------- timers ---------- */
let restEnd = 0, audio;
try { restEnd = Number(localStorage.getItem(REST_KEY)) || 0; } catch {}
function setRest(t) { restEnd = t; try { localStorage.setItem(REST_KEY, t); } catch {} tick(); }
const startRest = () => { if (db.rest > 0) setRest(Date.now() + db.rest * 1000); };
const stopRest = () => setRest(0);
function tick() {
  if (db.active && $('#elapsed')) $('#elapsed').textContent = clock((Date.now() - new Date(db.active.date)) / 1000);
  const left = Math.ceil((restEnd - Date.now()) / 1000);
  $('#rest').hidden = left <= 0;
  if (left > 0) { $('#resttime').textContent = clock(left); $('#restfill').style.width = `${Math.min(100, 100 * left / (db.rest || left))}%`; }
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
setInterval(tick, 250);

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
  start: d => { const p = db.plans[d.i]; begin(p?.name || 'Workout', p?.ex || []); },
  repeat: d => { const h = db.history[d.i]; begin(h.name, h.ex.map(e => e.name)); },
  template: d => { const t = TEMPLATES[d.i]; db.plans.push(structuredClone(t)); save(); render(); toast(`${t.name} added to your plans`); },
  detail: d => showDetail(d.name),
  fav: d => { db.favs = db.favs.includes(d.name) ? db.favs.filter(n => n !== d.name) : [...db.favs, d.name]; save(); $('#favwrap').innerHTML = favButton(d.name); if (page === 'library') $('#libresults').innerHTML = libraryGrid(); },
  group: d => { const x = $('.chips').scrollLeft; libGroup = d.g; render(); $('.chips').scrollLeft = x; },
  progtab: d => { progTab = d.k; render(); },
  logtab: d => { logTab = d.k; render(); },
  settings: showSettings,
  weight: () => askWeight('weight'),
  goal: () => askWeight('goal'),
  plates: d => showPlates(+d.i),
  video: (d, b) => {
    const slot = $(`#video-${d.i}`), open = !slot.childElementCount;
    slot.innerHTML = open ? videoHTML(db.active.ex[d.i].name) : '';
    b.setAttribute('aria-expanded', open);
  },
  done: d => {
    const e = db.active.ex[d.i], s = e.sets[d.j];
    let record = false;
    if (!s.done) {
      if (!(+s.reps >= 1)) return toast(isTimed(e.name) ? 'Enter the seconds first' : 'Enter your reps first');
      if (s.kg === '' && !isBodyweight(e.name)) return toast('Enter the weight first');
      try { audio ||= new AudioContext(); audio.resume(); } catch {}
      const best = [bestSet(e.name), ...e.sets.filter(x => x.done)].filter(Boolean).reduce((b, x) => !b || beats(x, b) ? x : b, null);
      record = !!bestSet(e.name) && beats(s, best);
    }
    s.done = !s.done; if (s.done) startRest();
    save(); refreshSets(+d.i);
    if (record) { toast('New personal record!'); celebrate(); }
  },
  addset: d => { const sets = db.active.ex[d.i].sets, p = sets.at(-1); sets.push({ kg: p?.kg ?? '', reps: p?.reps ?? '', done: false }); save(); refreshSets(+d.i); },
  delset: d => { const sets = db.active.ex[d.i].sets; if (sets.at(-1)?.done && !confirm('Remove a completed set?')) return; sets.pop(); save(); refreshSets(+d.i); },
  delex: d => { if (confirm('Remove this exercise?')) { db.active.ex.splice(d.i, 1); save(); render(); } },
  addex: () => showPicker(name => { db.active.ex.push(newExercise(name)); save(); closeSheet(); render(); }),
  pick: d => onPick?.(d.name),
  finish,
  discard: () => { if (confirm('Discard this workout?')) { db.active = null; stopRest(); save(); render(); } },
  editplan: d => { const p = db.plans[d.i]; draft = { index: +d.i, name: p?.name || '', ex: [...(p?.ex || [])] }; showPlanEditor(); },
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
    const a = Object.assign(document.createElement('a'), { href: url, download: `atlas-backup-${dayKey(new Date())}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
};
const FORMS = {
  weight: f => { db.weights.push({ kg: +f.kg, date: now() }); },
  goal: f => { db.start = +f.start; db.goal = +f.kg; },
  cardio: f => { db.cardio.push({ type: f.type.trim(), min: +f.min, km: +f.km, date: now() }); },
  food: f => { db.food.push({ cal: +f.cal, protein: +f.protein, date: now() }); },
  settings: f => { db.rest = +f.rest; db.note = f.note.trim(); db.target = +f.target; db.theme = f.theme; applyTheme(); }
};

document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) ACTIONS[b.dataset.a]?.(b.dataset, b); });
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
    db.active.ex[i].sets[j][k] = num(t.value, ''); save(); $('#livestats').innerHTML = liveStats();
  } else if (t.id === 'libsearch') { libQuery = t.value; $('#libresults').innerHTML = libraryGrid(); }
  else if (t.id === 'picksearch') $('#pickresults').innerHTML = pickRows(t.value);
  else if (t.id === 'planname') draft.name = t.value;
  else if (t.id === 'ptotal' || t.id === 'pbar') $('#presult').innerHTML = plateResult(+$('#ptotal').value, +$('#pbar').value);
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'chartex') { chartExercise = t.value; render(); }
  if (t.id !== 'import' || !t.files[0]) return;
  try {
    const d = JSON.parse(await t.files[0].text());
    if (!['plans', 'history', 'weights', 'cardio', 'food'].every(k => Array.isArray(d[k]))) throw Error();
    if (confirm('Replace all current data with this backup?')) { db = clean(d); save(); applyTheme(); closeSheet(); render(); toast('Backup restored'); }
  } catch { toast("That file isn't an Atlas backup"); }
  t.value = '';
});

document.querySelectorAll('#nav button').forEach(b => b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon)));
matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme);
applyTheme();
render();
tick();
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
