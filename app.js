(() => {
  'use strict';

  const MONTHS = 12;
  const MAXD = 31;
  const PALETTE = 5;
  const ERASE = -1;
  const KEY = '365px.v1';

  const now = new Date();
  const TODAY = { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() };
  const YEARS = [TODAY.y, TODAY.y + 1];

  const $ = (id) => document.getElementById(id);
  const grid = $('grid');
  const monthsRow = $('months');
  const dayLabels = $('daylabels');
  const stage = $('stage');
  const countEl = $('count');
  const yearLabel = $('yearlabel');
  const yearBtn = $('yearbtn');
  const paletteEl = $('palette');
  const undoBtn = $('undo');
  const sheet = $('sheet');
  const shot = $('shot');
  const cardNote = $('cardnote');

  /* ---------------- state ---------------- */

  const defaults = () => ({ v: 1, year: TODAY.y, color: 0, nudge: false, data: {}, seeded: {}, nudged: '' });
  let storageOK = true;
  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaults();
      const parsed = JSON.parse(raw);
      return Object.assign(defaults(), parsed, { data: parsed.data || {}, seeded: parsed.seeded || {} });
    } catch (e) {
      storageOK = false;
      return defaults();
    }
  }

  let saveTimer = null;
  function save(immediate) {
    clearTimeout(saveTimer);
    const write = () => {
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
        if (!storageOK) { storageOK = true; storageState(); }
      } catch (e) {
        if (storageOK) { storageOK = false; storageState(); }
      }
    };
    if (immediate) write(); else saveTimer = setTimeout(write, 260);
  }

  const yearData = (y) => (state.data[y] = state.data[y] || {});
  const key = (m, d) => m + '-' + d;
  const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
  const daysInYear = (y) => (new Date(y, 1, 29).getMonth() === 1 ? 366 : 365);

  /* ---------------- build ---------------- */

  let cells = new Map(); // "m-d" -> element

  function build() {
    const y = state.year;
    grid.textContent = '';
    monthsRow.textContent = '';
    dayLabels.textContent = '';
    cells = new Map();

    const ML = ['j','f','m','a','m','j','j','a','s','o','n','d'];
    for (let m = 0; m < MONTHS; m++) {
      const s = document.createElement('span');
      s.textContent = ML[m];
      monthsRow.appendChild(s);
    }
    for (let d = 1; d <= MAXD; d++) {
      const s = document.createElement('span');
      s.textContent = d === 1 || d === 31 || d % 5 === 0 ? String(d) : '';
      dayLabels.appendChild(s);
    }

    const frag = document.createDocumentFragment();
    for (let m = 0; m < MONTHS; m++) {
      const n = daysInMonth(y, m);
      for (let d = 1; d <= n; d++) {
        const el = document.createElement('div');
        el.className = 'cell';
        el.dataset.m = m;
        el.dataset.d = d;
        el.style.gridColumn = String(m + 1);
        el.style.gridRow = String(d);
        el.setAttribute('role', 'gridcell');
        el.setAttribute('aria-label', monthName(m) + ' ' + d);
        const v = yearData(y)[key(m, d)];
        if (typeof v === 'number') el.dataset.c = String(v);
        if (y === TODAY.y && m === TODAY.m && d === TODAY.d) el.classList.add('today');
        cells.set(key(m, d), el);
        frag.appendChild(el);
      }
    }
    grid.appendChild(frag);
  }

  const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const monthName = (m) => MONTH_NAMES[m];

  /* ---------------- first run ---------------- */

  function seed() {
    const y = state.year;
    if (state.seeded[y]) return false;
    state.seeded[y] = true;
    if (y === TODAY.y) {
      const k = key(TODAY.m, TODAY.d);
      if (yearData(y)[k] === undefined) yearData(y)[k] = state.color;
    }
    save(true);
    return true;
  }

  /* ---------------- layout ---------------- */

  const GAP_RATIO = 0.28;

  function fit() {
    const w = stage.clientWidth;
    const h = stage.clientHeight - 26; // month numerals + margin
    if (!w || !h) return;

    let cell = Math.floor(Math.min(w / (12 + 11 * GAP_RATIO), h / (31 + 30 * GAP_RATIO)));
    let gutter = 18;
    if (cell < 14) {
      gutter = 0;
      cell = Math.floor(Math.min((w + 26) / (12 + 11 * GAP_RATIO), h / (31 + 30 * GAP_RATIO)));
    }
    cell = Math.max(8, Math.min(cell, 36));
    const gap = Math.max(2, Math.round(cell * GAP_RATIO));

    const root = document.documentElement.style;
    root.setProperty('--cell-size', cell + 'px');
    root.setProperty('--gap', gap + 'px');
    root.setProperty('--gutter', gutter + 'px');
    dayLabels.style.display = gutter ? '' : 'none';
  }

  /* ---------------- render bits ---------------- */

  function countFilled() {
    return Object.keys(yearData(state.year)).length;
  }

  function daysLeft() {
    if (state.year > TODAY.y) return daysInYear(state.year);
    if (state.year < TODAY.y) return 0;
    const start = new Date(TODAY.y, 0, 1);
    const diff = Math.floor((now - start) / 86400000) + 1;
    return Math.max(0, daysInYear(state.year) - diff);
  }

  let countFlash = null;
  function renderCount(flashText) {
    const left = daysLeft();
    if (flashText) {
      countEl.textContent = flashText;
      countEl.classList.add('flash');
      clearTimeout(countFlash);
      countFlash = setTimeout(() => {
        countEl.classList.remove('flash');
        renderCount();
      }, 1100);
      return;
    }
    countEl.textContent = left + ' left';
  }

  /* ---------------- palette ---------------- */

  function buildPalette() {
    paletteEl.textContent = '';
    for (let i = 0; i < PALETTE; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.c = String(i);
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', 'colour ' + (i + 1));
      b.addEventListener('click', () => setColor(i));
      paletteEl.appendChild(b);
    }
    const e = document.createElement('button');
    e.type = 'button';
    e.className = 'chip erase';
    e.dataset.c = String(ERASE);
    e.setAttribute('role', 'radio');
    e.setAttribute('aria-label', 'erase');
    e.addEventListener('click', () => setColor(ERASE));
    paletteEl.appendChild(e);
    markPalette();
  }

  function setColor(c) {
    state.color = c;
    save();
    markPalette();
    tick();
  }

  function markPalette() {
    [...paletteEl.children].forEach((el) => {
      const on = Number(el.dataset.c) === state.color;
      el.classList.toggle('sel', on);
      el.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }

  /* ---------------- painting ---------------- */

  let painting = false;
  let underEl = null;
  let stroke = null;
  let lastStroke = null;
  let lastKey = null;
  let pending = null;

  function tick(ms) {
    if (navigator.vibrate) { try { navigator.vibrate(ms || 7); } catch (e) {} }
  }

  function paint(el) {
    if (!el || !el.classList.contains('cell')) return;
    const k = key(el.dataset.m, el.dataset.d);
    if (k === lastKey) return;
    lastKey = k;

    const prev = el.dataset.c === undefined ? null : Number(el.dataset.c);
    const next = state.color === ERASE ? null : state.color;
    if (prev === next) return;

    if (!stroke) stroke = [];
    stroke.push({ el, k, prev });

    if (next === null) {
      delete el.dataset.c;
      delete yearData(state.year)[k];
    } else {
      el.dataset.c = String(next);
      yearData(state.year)[k] = next;
    }

    if (underEl && underEl !== el) underEl.classList.remove('under');
    underEl = el;
    el.classList.add('under');
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    tick(7);
    renderCount(monthName(Number(el.dataset.m)) + ' ' + el.dataset.d);
    save();
  }

  function cellAt(x, y) {
    const el = document.elementFromPoint(x, y);
    return el && el.classList ? el.closest('.cell') : null;
  }

  function onDown(e) {
    if (e.pointerType === 'touch' && e.isPrimary === false) return;
    const el = e.target.closest ? e.target.closest('.cell') : null;
    if (!el) return;
    painting = true;
    stroke = [];
    lastKey = null;
    grid.setPointerCapture && e.pointerId !== undefined && grid.setPointerCapture(e.pointerId);
    paint(el);
  }

  function onMove(e) {
    if (!painting) return;
    if (pending) return;
    const x = e.clientX, y = e.clientY;
    pending = requestAnimationFrame(() => {
      pending = null;
      paint(cellAt(x, y));
    });
  }

  function onUp() {
    if (!painting) return;
    painting = false;
    lastKey = null;
    lastStroke = stroke;
    undoBtn.disabled = !(lastStroke && lastStroke.length);
    stroke = null;
    if (underEl) { underEl.classList.remove('under'); underEl = null; }
    renderCount();
  }

  grid.addEventListener('pointerdown', onDown);
  grid.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  undoBtn.addEventListener('click', () => {
    if (!lastStroke || !lastStroke.length) return;
    lastStroke.forEach(({ el, k, prev }) => {
      if (prev === null) { delete el.dataset.c; delete yearData(state.year)[k]; }
      else { el.dataset.c = String(prev); yearData(state.year)[k] = prev; }
    });
    lastStroke = null;
    undoBtn.disabled = true;
    renderCount();
    save(true);
    tick(10);
  });

  /* ---------------- year switch ---------------- */

  yearBtn.addEventListener('click', () => {
    const i = YEARS.indexOf(state.year);
    state.year = YEARS[(i + 1) % YEARS.length];
    save();
    draw();
  });

  /* ---------------- entrance ---------------- */

  function entrance() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let i = 0;
    cells.forEach((el) => {
      const d = Number(el.dataset.d) - 1;
      const m = Number(el.dataset.m);
      el.style.animationDelay = (d * 6 + m * 3) + 'ms';
      el.classList.add('enter');
      i++;
    });
    setTimeout(() => {
      cells.forEach((el) => { el.classList.remove('enter'); el.style.animationDelay = ''; });
    }, 1100);
  }

  /* ---------------- share ---------------- */

  let blobUrl = null;
  let file = null;

  function fmt(n) { return String(n); }

  function drawShare() {
    const W = 1080, H = 1920;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');

    x.fillStyle = '#0a0a0b';
    x.fillRect(0, 0, W, H);

    const pad = 84;
    const gap = 12;
    const top = 190, bottom = 170;
    const availH = H - top - bottom;
    let cell = Math.floor(Math.min((W - pad * 2 - 11 * gap) / 12, (availH - 30 * gap) / 31));
    cell = Math.max(10, cell);
    const gw = 12 * cell + 11 * gap;
    const gh = 31 * cell + 30 * gap;
    const gx = Math.round((W - gw) / 2);
    const gy = Math.round(top + (availH - gh) / 2);

    const y = state.year;
    const d = yearData(y);

    for (let m = 0; m < MONTHS; m++) {
      const n = daysInMonth(y, m);
      for (let dd = 1; dd <= n; dd++) {
        const v = d[key(m, dd)];
        x.fillStyle = typeof v === 'number' ? '#' + ['e8382f', 'f2a03c', '3fbf8f', '5b8def', 'b18cfe'][v] : '#17171a';
        x.fillRect(gx + m * (cell + gap), gy + (dd - 1) * (cell + gap), cell, cell);
      }
    }

    x.textBaseline = 'alphabetic';
    x.fillStyle = '#f4f2ee';
    x.font = '600 62px Melange, sans-serif';
    x.textAlign = 'left';
    x.fillText(String(y), pad, 126);

    x.font = '20px Pixel, monospace';
    x.fillStyle = '#77777f';
    x.textAlign = 'right';
    x.fillText(countFilled() + ' / 365', W - pad, 120);

    x.textAlign = 'left';
    x.fillStyle = '#f4f2ee';
    x.font = '600 32px Melange, sans-serif';
    x.fillText('365px', pad, H - 82);
    const wm = x.measureText('365px').width;
    x.font = '350 26px Melange, sans-serif';
    x.fillStyle = '#6a6a72';
    x.fillText('a year in pixels', pad + wm + 18, H - 82);

    x.font = '16px Pixel, monospace';
    x.fillStyle = '#55555d';
    x.textAlign = 'right';
    const host = (location.host + location.pathname).replace(/^www\./, '').replace(/\/$/, '');
    x.fillText(host, W - pad, H - 86);

    return c;
  }

  async function openSheet() {
    sheet.hidden = false;
    document.getElementById('app').classList.add('sharing');
    requestAnimationFrame(() => sheet.classList.add('open'));

    try {
      await Promise.all([
        document.fonts.load('600 74px Melange'),
        document.fonts.load('22px Pixel')
      ]);
    } catch (e) {}

    const canvas = drawShare();
    canvas.toBlob((b) => {
      if (!b) return;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      blobUrl = URL.createObjectURL(b);
      shot.src = blobUrl;
      file = new File([b], '365px-' + state.year + '.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        $('systemshare').hidden = false;
      }
    }, 'image/png');
  }

  function closeSheet() {
    sheet.classList.remove('open');
    document.getElementById('app').classList.remove('sharing');
    setTimeout(() => { sheet.hidden = true; }, 240);
  }

  $('sharebtn').addEventListener('click', openSheet);
  $('cardclose').addEventListener('click', closeSheet);
  $('sheetbg').addEventListener('click', closeSheet);
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });

  $('savebtn').addEventListener('click', () => {
    if (!blobUrl) return;
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = '365px-' + state.year + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('saved');
    tick(12);
  });

  $('systemshare').addEventListener('click', async () => {
    if (!file) return;
    try {
      await navigator.share({
        files: [file],
        text: 'my ' + state.year + ' in pixels'
      });
    } catch (e) {}
  });

  /* ---------------- toast ---------------- */

  let toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    requestAnimationFrame(() => toastEl.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1400);
  }

  /* ---------------- nudge ---------------- */

  function nudgeNote() {
    cardNote.textContent = '';
    const row = document.createElement('div');
    row.className = 'nudgerow';

    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mini';
    b.id = 'nudgebtn';
    b.textContent = state.nudge ? '9pm nudge on' : '9pm nudge off';
    b.setAttribute('aria-pressed', state.nudge ? 'true' : 'false');
    b.addEventListener('click', async () => {
      if (state.nudge) { state.nudge = false; save(true); nudgeNote(); return; }
      if (!('Notification' in window)) { toast('not supported here'); return; }
      let perm = Notification.permission;
      if (perm === 'default') perm = await Notification.requestPermission();
      if (perm !== 'granted') { toast('notifications blocked'); return; }
      state.nudge = true;
      save(true);
      nudgeNote();
      toast('nudge on');
    });
    row.appendChild(b);

    const install = document.createElement('button');
    install.type = 'button';
    install.className = 'mini';
    install.textContent = deferredPrompt ? 'add to home' : '';
    if (deferredPrompt) {
      install.addEventListener('click', async () => {
        deferredPrompt.prompt();
        try { await deferredPrompt.userChoice; } catch (e) {}
        deferredPrompt = null;
        nudgeNote();
      });
    }
    if (deferredPrompt) row.appendChild(install);

    cardNote.appendChild(row);

    const dim = document.createElement('span');
    dim.className = 'mini dims';
    dim.textContent = '1080 \u00d7 1920';
    cardNote.appendChild(dim);
  }

  function maybeNotify() {
    if (!state.nudge) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    if (state.year !== TODAY.y) return;
    if (now.getHours() < 21) return;
    const todayKey = key(TODAY.m, TODAY.d);
    if (yearData(state.year)[todayKey] !== undefined) return;
    const stamp = TODAY.y + '-' + TODAY.m + '-' + TODAY.d;
    if (state.nudged === stamp) return;
    state.nudged = stamp;
    save(true);
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then((reg) => {
        reg.showNotification('365px', {
          body: "today's square is still empty",
          icon: './icon-192.png',
          badge: './icon-192.png',
          tag: '365px-daily'
        });
      }).catch(() => {});
    }
  }

  /* ---------------- install ---------------- */

  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (!sheet.hidden) nudgeNote();
  });

  function storageState() {
    const n = $('devnote');
    if (!n) return;
    if (storageOK) { n.textContent = 'saved on this device only'; n.classList.remove('warn'); }
    else { n.textContent = 'not saving on this device. save a file'; n.classList.add('warn'); }
  }
  /* ---------------- file ---------------- */

  function exportFile() {
    try {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = '365px-' + state.year + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      renderCount('file saved');
    } catch (e) { renderCount('no file'); }
  }

  function importFile(f) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const p = JSON.parse(String(r.result));
        if (!p || typeof p !== 'object' || !p.data || typeof p.data !== 'object') throw new Error('bad');
        state = Object.assign(defaults(), p, { data: p.data || {}, seeded: p.seeded || {} });
        if (YEARS.indexOf(state.year) < 0) state.year = TODAY.y;
        if (typeof state.color !== 'number') state.color = 0;
        save(true);
        draw(false);
        const chip = paletteEl.querySelector('[data-c="' + state.color + '"]');
        if (chip) chip.click();
        renderCount('year loaded');
      } catch (e) { renderCount('no file'); }
    };
    r.onerror = () => renderCount('no file');
    r.readAsText(f);
  }

  $('exportbtn').addEventListener('click', exportFile);
  $('importbtn').addEventListener('click', () => $('importfile').click());
  $('importfile').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) importFile(f);
    e.target.value = '';
  });

  /* ---------------- draw ---------------- */

  function draw(withEntrance) {
    yearLabel.textContent = String(state.year);
    yearBtn.querySelector('.caret').style.transform = state.year === YEARS[YEARS.length - 1] ? 'rotate(180deg)' : '';
    build();
    renderCount();
    fit();
    if (withEntrance) entrance();
  }

  /* ---------------- boot ---------------- */

  buildPalette();
  state.color = typeof state.color === 'number' ? state.color : 0;
  markPalette();
  const didSeed = seed();
  draw(true);
  storageState();
  if (didSeed) renderCount();

  let raf = null;
  window.addEventListener('resize', () => {
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => fit());
  });
  window.addEventListener('orientationchange', () => setTimeout(fit, 250));

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  if (location.search.indexOf('sheet') >= 0) setTimeout(openSheet, 500);
  setTimeout(maybeNotify, 900);
  window.addEventListener('visibilitychange', () => { if (!document.hidden) maybeNotify(); });
})();
