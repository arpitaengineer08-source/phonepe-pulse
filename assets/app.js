/* PhonePe Pulse dashboard - UI layer. All numbers come from engine.js. */
(function () {
  'use strict';

  /* ---------- fail loudly and helpfully if something did not load ---------- */
  var fatalEl = document.getElementById('fatal');
  function showFatal(msg) { fatalEl.hidden = false; fatalEl.innerHTML = msg; var s = document.getElementById('splash'); if (s) s.classList.add('gone'); }
  var missing = [];
  if (!window.echarts) missing.push('assets/vendor/echarts.min.js');
  if (!window.PP_DATA) missing.push('assets/data.js');
  if (!window.PP_GEO) missing.push('assets/geo.js');
  if (!window.PPEngine) missing.push('assets/engine.js');
  if (missing.length) {
    showFatal('<b>Some files did not load:</b> ' + missing.join(', ') + '.<br>Keep the <code>assets</code> folder next to <code>index.html</code> and open the page again.');
    return;
  }
  window.addEventListener('error', function (e) { if (e && e.message && !/ResizeObserver/.test(e.message)) console.error(e.error || e.message); });

  var D = window.PP_DATA, G = window.PP_GEO, E = window.PPEngine, ech = window.echarts;
  var eng = E.create(D), ALL = -1, M = E.METRICS, NQ = D.quarters.length;
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FONT = 'Figtree, "Segoe UI", system-ui, sans-serif';
  var $ = function (id) { return document.getElementById(id); };

  var PALETTES = {
    violet: { name: 'Violet', c: ['#2d1b5e', '#4a2a94', '#6a3fd1', '#8f5cff', '#c4a3ff', '#ffe9a8'] },
    sunset: { name: 'Sunset', c: ['#35103f', '#7a1f6d', '#c2306c', '#ff5f6d', '#ff9a5a', '#ffe08a'] },
    ocean:  { name: 'Ocean',  c: ['#0a2535', '#0b4a63', '#0f7f93', '#1fb6c9', '#6fe0e0', '#d6fbf2'] },
    aurora: { name: 'Aurora', c: ['#10282a', '#14513f', '#1f8a5b', '#3ee6b4', '#a4f27a', '#f2ff9c'] },
    mono:   { name: 'Mono',   c: ['#2a2a3a', '#44445a', '#66667f', '#8f8fa8', '#c0c0d4', '#f4f4ff'] }
  };
  var THEMES = {
    dark:  { text: '#f1ecff', text2: '#e4dcff', text3: '#cfc5ee', ax: '#a99ccf', grid: 'rgba(190,170,255,.1)', ttBg: 'rgba(24,13,50,.96)', ttBorder: 'rgba(190,170,255,.3)',
             panelBorder: '#21153f', area: '#2a1a52', regionLine: 'rgba(255,255,255,.28)', bgBar: 'rgba(255,255,255,.04)', band: 'rgba(190,170,255,.08)',
             ref: 'rgba(255,255,255,.22)', ref2: 'rgba(255,255,255,.35)', gold: '#ffc857', mint: '#3ee6b4', rose: '#ff6b8b', shadow: 'rgba(0,0,0,.5)' },
    light: { text: '#1d1238', text2: '#2b1d52', text3: '#3d2e6b', ax: '#6a5d92', grid: 'rgba(60,40,120,.12)', ttBg: 'rgba(255,255,255,.98)', ttBorder: 'rgba(60,40,120,.28)',
             panelBorder: '#ffffff', area: '#e9e3f8', regionLine: 'rgba(40,20,90,.35)', bgBar: 'rgba(60,40,120,.06)', band: 'rgba(60,40,120,.07)',
             ref: 'rgba(40,20,90,.25)', ref2: 'rgba(40,20,90,.4)', gold: '#d98a00', mint: '#0e9f78', rose: '#dc3d66', shadow: 'rgba(40,20,90,.25)' }
  };
  var theme = 'dark', C = THEMES.dark, AX, GRID, TT;
  function applyTheme(name) {
    theme = THEMES[name] ? name : 'dark'; C = THEMES[theme]; AX = C.ax; GRID = C.grid;
    TT = { backgroundColor: C.ttBg, borderColor: C.ttBorder, borderWidth: 1, padding: [10, 12], textStyle: { color: C.text, fontFamily: FONT, fontSize: 13 },
      extraCssText: 'border-radius:12px;box-shadow:0 12px 40px ' + C.shadow + ';' };
    document.documentElement.setAttribute('data-theme', theme);
    var btn = document.getElementById('themeBtn'); if (btn) { btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'); btn.title = btn.getAttribute('aria-label'); }
  }
  function themePal(p) { return theme === 'light' ? p.slice().reverse() : p; }
  var TYPE_COLORS = ['#8f5cff', '#3ee6b4', '#ffc857', '#ff6b8b', '#59c3ff'];

  /* ---------- state ---------- */
  var DEFAULTS = { metric: 'amount', year: 'all', quarter: 'all', state: ALL, type: ALL, brand: ALL, level: 'state', top: 10, basis: 'yoy', palette: 'violet', compare: ALL };
  var S = Object.assign({}, DEFAULTS);
  var NUMERIC = { state: 1, type: 1, brand: 1, top: 1, compare: 1 };
  var HASHKEYS = { metric: 'm', year: 'y', quarter: 'q', state: 's', type: 't', brand: 'b', level: 'l', top: 'n', basis: 'g', palette: 'p', compare: 'c' };

  /* ---------- control definitions: 11 dropdowns ---------- */
  var years = []; D.quarters.forEach(function (q) { if (years.indexOf(q.y) < 0) years.push(q.y); });
  var stateOpts = D.states.map(function (s, i) { return [i, s.name]; });
  var CONTROLS = [
    { g: 'What to measure', items: [
      { k: 'metric', label: 'Metric', tip: 'The number the map, ranking and charts are built on', opts: function () { return Object.keys(M).map(function (k) { return [k, M[k].label]; }); } },
      { k: 'type', label: 'Payment type', tip: 'Filters state-level transactions by what was paid for', opts: function () { return [[ALL, 'All payment types']].concat(D.types.map(function (t, i) { return [i, t]; })); } },
      { k: 'brand', label: 'Device brand', tip: 'Highlights one phone brand in the brand panel', opts: function () { return [[ALL, 'All brands']].concat(D.brands.map(function (b, i) { return [i, b]; })); } }
    ] },
    { g: 'When', items: [
      { k: 'year', half: true, label: 'Year', opts: function () { return [['all', 'All years']].concat(years.map(function (y) { return [y, String(y)]; })); } },
      { k: 'quarter', half: true, label: 'Quarter', tip: 'Q1 Jan-Mar, Q2 Apr-Jun, Q3 Jul-Sep, Q4 Oct-Dec', opts: function () { return [['all', 'All'], [1, 'Q1'], [2, 'Q2'], [3, 'Q3'], [4, 'Q4']]; } }
    ] },
    { g: 'Where', items: [
      { k: 'state', label: 'State / UT', tip: 'Also changes when you click the map', opts: function () { return [[ALL, 'All India']].concat(stateOpts); } },
      { k: 'compare', label: 'Compare with', tip: 'Adds a second state to the trend, growth and scatter charts', opts: function () { return [[ALL, 'No comparison']].concat(stateOpts); } },
      { k: 'level', half: true, label: 'Rank by', opts: function () { return [['state', 'States'], ['district', 'Districts']]; } },
      { k: 'top', half: true, label: 'Show', opts: function () { return [[5, 'Top 5'], [10, 'Top 10'], [15, 'Top 15'], [20, 'Top 20']]; } }
    ] },
    { g: 'Look and feel', items: [
      { k: 'basis', label: 'Growth basis', tip: 'Year-on-year compares with the same quarter a year earlier', opts: function () { return [['yoy', 'Year on year'], ['qoq', 'Quarter on quarter']]; } },
      { k: 'palette', label: 'Map colours', opts: function () { return Object.keys(PALETTES).map(function (k) { return [k, PALETTES[k].name]; }); } }
    ] }
  ];
  var selects = {};
  function buildControls() {
    var host = $('controls');
    CONTROLS.forEach(function (grp) {
      var g = document.createElement('div'); g.className = 'grp';
      g.innerHTML = '<h3>' + grp.g + '</h3>';
      var pairHost = null;
      grp.items.forEach(function (it) {
        var wrap = document.createElement('label'); wrap.className = 'ctl'; if (it.tip) wrap.title = it.tip;
        wrap.innerHTML = '<span>' + it.label + '</span><div class="sel"><select id="sel-' + it.k + '"></select></div>';
        var sel = wrap.querySelector('select');
        it.opts().forEach(function (o) { var op = document.createElement('option'); op.value = String(o[0]); op.textContent = o[1]; sel.appendChild(op); });
        sel.value = String(S[it.k]);
        sel.addEventListener('change', function () { stopPlay(); setVal(it.k, parseVal(it.k, sel.value)); });
        selects[it.k] = { el: sel, wrap: wrap };
        if (it.half) { if (!pairHost || pairHost.children.length >= 2) { pairHost = document.createElement('div'); pairHost.className = 'row2'; g.appendChild(pairHost); } pairHost.appendChild(wrap); }
        else { pairHost = null; g.appendChild(wrap); }
      });
      host.appendChild(g);
    });
  }
  function parseVal(k, v) {
    if (NUMERIC[k]) return Number(v);
    if (k === 'year') return v === 'all' ? 'all' : Number(v);
    if (k === 'quarter') return v === 'all' ? 'all' : Number(v);
    return v;
  }
  function setVal(k, v, flash) {
    S[k] = v;
    if (selects[k]) {
      selects[k].el.value = String(v);
      if (flash) { selects[k].wrap.classList.remove('flash'); void selects[k].wrap.offsetWidth; selects[k].wrap.classList.add('flash'); }
    }
    schedule();
  }

  /* ---------- helpers ---------- */
  var accent = function () { return PALETTES[S.palette].c[3]; };
  var scopeName = function (s) { return s === ALL ? 'All India' : D.states[s].name; };
  var typeName = function () { return S.type === ALL ? 'all payment types' : D.types[S.type]; };
  function ctx() {
    return { idxs: eng.periodIdx(S.year, S.quarter), effType: S.metric === 'users' ? ALL : S.type, pal: themePal(PALETTES[S.palette].c) };
  }
  var fm = function (m, v) { return E.fmtMetric(m, v); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  function animateValue(el, to, fmt) {
    var from = el._v === undefined ? 0 : el._v;
    if (REDUCED || from === to) { el.textContent = fmt(to); el._v = to; return; }
    if (el._raf) cancelAnimationFrame(el._raf);
    var t0 = performance.now(), dur = 750;
    (function step(now) {
      var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(from + (to - from) * e);
      if (p < 1) el._raf = requestAnimationFrame(step); else { el._v = to; el.textContent = fmt(to); }
    })(t0);
    el._v = to;
  }
  function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200); }

  /* ---------- charts ---------- */
  var charts = {};
  function chart(id) {
    if (!charts[id]) {
      var el = $(id); charts[id] = ech.init(el, null, { renderer: 'canvas' });
      if (window.ResizeObserver) new ResizeObserver(function () { charts[id].resize(); }).observe(el);
    }
    return charts[id];
  }
  window.addEventListener('resize', function () { Object.keys(charts).forEach(function (k) { charts[k].resize(); }); });

  function base() {
    return { textStyle: { fontFamily: FONT, color: C.text3 }, animationDuration: 900, animationEasing: 'cubicOut', animationDurationUpdate: 650, animationEasingUpdate: 'cubicInOut' };
  }
  function valAxis(fmt, extra) {
    return Object.assign({ type: 'value', axisLabel: { color: AX, fontSize: 11.5, formatter: fmt }, splitLine: { lineStyle: { color: GRID } }, axisLine: { show: false }, axisTick: { show: false } }, extra || {});
  }
  function catAxis(data, extra) {
    return Object.assign({ type: 'category', data: data, axisLabel: { color: AX, fontSize: 11.5 }, axisLine: { lineStyle: { color: GRID } }, axisTick: { show: false } }, extra || {});
  }
  var qLabels = D.quarters.map(function (q) { return q.l; });
  var qShort = D.quarters.map(function (q) { return q.q === 1 ? String(q.y) : 'Q' + q.q; });
  function hex2rgba(h, a) { var n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  var stateIdx = {}; D.states.forEach(function (s, i) { stateIdx[s.name] = i; });

  var INDIA_CENTER = [82.6, 22.6];

  /* ---------- renderers ---------- */
  var renderQueued = false, firstRender = true;
  function schedule() { if (renderQueued) return; renderQueued = true; requestAnimationFrame(function () { renderQueued = false; renderAll(); }); }

  function renderAll() {
    var c = ctx();
    renderHead(c); renderNotes(); renderKPIs(c); renderMap(c); renderRank(c); renderTrend(c); renderGrowth(c);
    renderMix(c); renderBrand(c); renderHeat(c); renderScatter(c); renderInsights(c); renderTable(c);
    syncScrub(); syncHash();
    document.documentElement.style.setProperty('--accent', accent());
    firstRender = false;
  }

  /* headline, chips, notes */
  function renderHead(c) {
    var m = M[S.metric];
    $('headline').textContent = m.label + (S.state === ALL ? ' across India' : ' in ' + D.states[S.state].name);
    $('subline').textContent = eng.periodLabel(S.year, S.quarter) + (S.type !== ALL && S.metric !== 'users' ? ', ' + typeName() : '') +
      (S.compare !== ALL ? '. Compared with ' + D.states[S.compare].name + '.' : '.');
    var chips = [['Period', eng.periodLabel(S.year, S.quarter)], ['Area', scopeName(S.state)]];
    if (S.type !== ALL && S.metric !== 'users') chips.push(['Type', D.types[S.type]]);
    if (S.compare !== ALL) chips.push(['Vs', D.states[S.compare].name]);
    $('chips').innerHTML = chips.map(function (x) { return '<span class="chip">' + x[0] + ': <b>' + esc(x[1]) + '</b></span>'; }).join('');
    $('brandEnd').textContent = D.quarters[D.meta.brandLast].l;
  }
  function renderNotes() {
    var n = [], idxs = eng.periodIdx(S.year, S.quarter);
    if (S.metric === 'users' && S.type !== ALL) n.push('Registered users are not split by payment type, so the payment type filter does not change this metric.');
    if ((S.level === 'district' || S.state !== ALL) && S.type !== ALL && S.metric !== 'users') n.push('District data has no payment-type split, so district views (the map of a state, district ranking and table) include all payment types.');
    if (S.year === 'all' && S.quarter !== 'all') n.push('Showing Q' + S.quarter + ' of every year added together. Pick a year to look at one quarter.');
    if ((S.metric === 'users' || S.metric === 'tpu' || S.metric === 'vpu') && idxs.length > 1) n.push('Registered users are a running total, so this shows the count at the end of the period instead of adding quarters together.');
    if (S.year === D.quarters[0].y && S.basis === 'yoy') n.push('There is no ' + (S.year - 1) + ' data, so year-on-year growth is not available for ' + S.year + '. Switch the growth basis to quarter on quarter to see it.');
    $('notes').innerHTML = n.slice(0, 3).map(function (t) { return '<div class="note">' + esc(t) + '</div>'; }).join('');
  }

  /* KPIs */
  var KPI_DEFS = [
    { m: 'amount', label: 'Payment value' }, { m: 'count', label: 'Transactions' }, { m: 'users', label: 'Registered users' },
    { m: 'ticket', label: 'Avg. ticket size' }, { m: 'tpu', label: 'Txns per user' }, { m: 'cagr', label: 'Compound growth' }
  ];
  function buildKPIs() {
    $('kpis').innerHTML = KPI_DEFS.map(function (k, i) {
      return '<button class="kpi' + (k.m === 'cagr' ? ' cagr' : '') + '" type="button" data-m="' + k.m + '" id="kpi-' + i + '">' +
        '<span class="lab">' + k.label + '</span><span class="val">-</span><span class="delta flat">-</span><span class="vs"></span>' +
        '<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"></svg></button>';
    }).join('');
    $('kpis').addEventListener('click', function (e) {
      var b = e.target.closest('.kpi'); if (!b) return; var m = b.getAttribute('data-m');
      if (m !== 'cagr') { stopPlay(); setVal('metric', m, true); }
    });
  }
  function sparkSVG(vals) {
    var mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals), rng = mx - mn || 1;
    var pts = vals.map(function (v, i) { return [(i / (vals.length - 1)) * 100, 27 - ((v - mn) / rng) * 24]; });
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('');
    return '<path class="ln" d="' + d + '" vector-effect="non-scaling-stroke"/>';
  }
  function renderKPIs(c) {
    var pp = eng.prevPeriod(S.year, S.quarter);
    KPI_DEFS.forEach(function (k, i) {
      var el = $('kpi-' + i), valEl = el.querySelector('.val'), dEl = el.querySelector('.delta'), vsEl = el.querySelector('.vs');
      var m = k.m === 'cagr' ? S.metric : k.m;
      var type = (m === 'users') ? ALL : S.type;
      el.classList.toggle('on', k.m === S.metric);
      var sv = eng.series(S.state, m, type);
      if (k.m === 'cagr') {
        var cg = eng.cagr(S.state, m, type);
        el.querySelector('.lab').textContent = 'Compound growth a year';
        if (cg === null) { valEl.textContent = 'n/a'; valEl._v = undefined; } else animateValue(valEl, cg, function (v) { return E.fmtPct(v, 1); });
        dEl.style.display = 'none'; vsEl.textContent = M[m].label + ', ' + D.quarters[0].y + ' to ' + D.quarters[NQ - 1].y;
      } else {
        var cur = eng.value(S.state, m, c.idxs, type);
        animateValue(valEl, cur, function (v) { return fm(m, v); });
        el.querySelector('.lab').textContent = k.label + (m === 'users' && c.idxs.length > 1 ? ' (period end)' : '');
        var a = eng.value(S.state, m, pp.cur, type), b = eng.value(S.state, m, pp.prev, type);
        dEl.style.display = '';
        if (!pp.prev.length || !(b > 0)) { dEl.className = 'delta flat'; dEl.textContent = 'No earlier data'; vsEl.textContent = ''; }
        else {
          var pct = (a - b) / b * 100;
          dEl.className = 'delta ' + (pct > 0.05 ? 'up' : pct < -0.05 ? 'down' : 'flat');
          dEl.textContent = (pct > 0.05 ? '\u25B2 ' : pct < -0.05 ? '\u25BC ' : '') + E.fmtPct(pct, 1);
          vsEl.textContent = pp.label;
        }
      }
      var svg = el.querySelector('svg'); svg.innerHTML = sparkSVG(sv);
    });
  }

  /* ---------- MAP: India (states) <-> state (districts) ---------- */
  var mapRaf = 0, mapPrev = null, mapKey = null, tipRows = {}, tipRank = {}, tipTotal = 36, forceMap = true, regD = {};
  function quantilePieces(vals, pal, fmt) {
    var v = vals.filter(function (x) { return x > 0; }).sort(function (a, b) { return a - b; });
    if (!v.length) return [{ lte: 0, label: 'No data', color: pal[0] }];
    var q = function (p) { return v[Math.min(v.length - 1, Math.floor(p * (v.length - 1)))]; };
    var cuts = [q(1 / 6), q(2 / 6), q(3 / 6), q(4 / 6), q(5 / 6)], uniq = [];
    cuts.forEach(function (x) { if (!uniq.length || x > uniq[uniq.length - 1]) uniq.push(x); });
    var pieces = [], lo = null;
    uniq.forEach(function (x, i) {
      var p = { color: pal[i], label: (lo === null ? 'Up to ' + fmt(x) : fmt(lo) + ' to ' + fmt(x)) };
      if (lo === null) p.lte = x; else { p.gt = lo; p.lte = x; }
      pieces.push(p); lo = x;
    });
    pieces.push({ gt: lo, color: pal[Math.min(5, uniq.length)], label: fmt(lo) + ' and above' });
    return pieces;
  }
  function stateFeature(n) { return G.features.filter(function (x) { return x.properties.name === n; })[0]; }
  /* district boundaries for one state; states with no district shapes (e.g. Delhi) fall back to one state shape */
  function districtGeo(stateName) {
    var key = 'd:' + stateName;
    if (!regD[key]) {
      var feats = (window.PP_DGEO || {})[stateName], fallback = false;
      if (!feats || feats.length < 4) { var f = stateFeature(stateName); feats = [{ type: 'Feature', properties: { name: stateName, cx: f.properties.cx, cy: f.properties.cy }, geometry: f.geometry }]; fallback = true; }
      ech.registerMap(key, { type: 'FeatureCollection', features: feats });
      regD[key] = { key: key, feats: feats, fallback: fallback };
    }
    return regD[key];
  }
  function renderMap(c) {
    var m = S.metric, pal = c.pal, inState = S.state !== ALL, chartM = chart('chMap');
    var vals = {}, names = [], markers = [], info = null, rows, total = 0, drawnCount = 0, allCount = 0, undrawnShare = 0;
    var share = (m === 'count' || m === 'amount' || m === 'users');
    tipRows = {}; tipRank = {};
    if (inState) {
      var stName = D.states[S.state].name; info = districtGeo(stateName_(stName));
      if (info.fallback) {
        var sr = eng.stateRows(c.idxs, c.effType)[S.state]; rows = [sr]; vals[stName] = sr[m]; names = [stName]; tipRows[stName] = sr; tipRank[stName] = null;
        markers = [{ name: stName, value: [info.feats[0].properties.cx, info.feats[0].properties.cy, sr[m], 1] }];
        allCount = eng.districtRows(S.state, c.idxs).length; drawnCount = 0;
      } else {
        rows = eng.districtRows(S.state, c.idxs); allCount = rows.length;
        var cen = {}; info.feats.forEach(function (f) { cen[f.properties.name] = f.properties; });
        var sorted0 = rows.slice().sort(function (a, b) { return b[m] - a[m]; }); sorted0.forEach(function (r, i) { tipRank[r.name] = i + 1; });
        var tot0 = rows.reduce(function (x, r) { return x + r[m]; }, 0);
        rows.forEach(function (r) { if (cen[r.name]) { vals[r.name] = r[m]; names.push(r.name); tipRows[r.name] = r; drawnCount++; } else undrawnShare += tot0 > 0 ? r[m] / tot0 * 100 : 0; });
        markers = names.map(function (n) { return { n: n, v: vals[n] }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 3).filter(function (x) { return x.v > 0; })
          .map(function (x, i) { return { name: x.n, value: [cen[x.n].cx, cen[x.n].cy, x.v, i + 1] }; });
      }
      tipTotal = allCount; total = rows.reduce(function (x, r) { return x + r[m]; }, 0);
    } else {
      rows = eng.stateRows(c.idxs, c.effType);
      rows.forEach(function (r) { vals[r.name] = r[m]; names.push(r.name); tipRows[r.name] = r; });
      var sorted = rows.slice().sort(function (a, b) { return b[m] - a[m]; }); sorted.forEach(function (r, i) { tipRank[r.name] = i + 1; });
      total = rows.reduce(function (x, r) { return x + r[m]; }, 0); tipTotal = D.states.length;
      markers = sorted.slice(0, 5).filter(function (r) { return r[m] > 0; }).map(function (r, i) { var f = stateFeature(r.name).properties; return { name: r.name, value: [f.cx, f.cy, r[m], i + 1] }; });
    }

    var key = inState ? 'S:' + S.state : 'I', full = firstRender || forceMap || mapKey !== key;
    var swapped = !firstRender && mapKey !== key;
    var mapName = inState ? info.key : 'india';
    var geo = { map: mapName, roam: true, scaleLimit: { min: 1, max: 9 }, aspectScale: 0.95, selectedMode: false,
      layoutCenter: inState ? ['54%', '53%'] : ['54%', '50%'], layoutSize: inState ? '88%' : '104%',
      itemStyle: { areaColor: C.area, borderColor: C.regionLine, borderWidth: inState ? 0.8 : 0.6 },
      emphasis: { label: { show: true, color: C.text, fontWeight: 700, fontSize: 12, fontFamily: FONT }, itemStyle: { borderColor: C.text, borderWidth: 1.6, shadowBlur: 22, shadowColor: hex2rgba(pal[3], 0.9) } },
      label: { show: false } };
    if (full) { geo.zoom = 1; geo.center = inState ? undefined : INDIA_CENTER; }
    var pieces = quantilePieces(Object.keys(vals).map(function (n) { return vals[n]; }), pal, function (v) { return fm(m, v); });
    var startVals = (!full && mapPrev && !REDUCED) ? mapPrev : null;
    var opt = Object.assign(base(), {
      tooltip: Object.assign({}, TT, { trigger: 'item', formatter: function (p) {
        if (p.seriesType !== 'map' || !tipRows[p.name]) return '';
        var r = tipRows[p.name], where = inState && !info.fallback ? '' : '';
        return '<div style="font-family:' + FONT + ';min-width:190px"><div style="font-weight:700;font-size:14.5px;margin-bottom:6px">' + esc(p.name) + '</div>' +
          '<div style="color:' + C.ax + '">' + M[m].label + '</div><div style="font-size:20px;font-weight:700;color:' + C.gold + ';margin:1px 0 6px">' + fm(m, r[m]) + '</div>' +
          (tipRank[p.name] ? '<div style="color:' + C.text3 + '">Rank <b>#' + tipRank[p.name] + '</b> of ' + tipTotal + (share && total > 0 ? ' &middot; ' + E.nf(r[m] / total * 100, 1) + '% of ' + (inState ? esc(D.states[S.state].name) : 'India') : '') + '</div>' : '') +
          '<div style="color:' + C.ax + ';margin-top:6px;font-size:12px">' + E.fmtCount(r.count) + ' txns &middot; ' + E.fmtInr(r.amount) + ' &middot; ' + E.fmtCount(r.users) + ' users</div></div>';
      } }),
      visualMap: { type: 'piecewise', pieces: pieces, left: 14, bottom: 8, itemWidth: 14, itemHeight: 14, itemGap: 5, textStyle: { color: C.text3, fontSize: 11.5, fontFamily: FONT }, selectedMode: false, orient: 'vertical', seriesIndex: [0] },
      geo: geo,
      series: [
        { id: 'regions', type: 'map', geoIndex: 0, data: names.map(function (n) { return { name: n, value: startVals && startVals[n] !== undefined ? startVals[n] : vals[n] }; }) },
        { id: 'top5', type: 'effectScatter', coordinateSystem: 'geo', silent: true, z: 6, data: markers,
          symbolSize: function (v) { return Math.max(11, 17 - v[3] * 1.4); }, showEffectOn: 'render',
          rippleEffect: { brushType: 'stroke', scale: 3.4, period: 4.2 }, itemStyle: { color: C.gold, shadowBlur: 12, shadowColor: C.gold },
          label: { show: true, formatter: function (p) { return p.value[3]; }, position: 'inside', color: '#2a1c00', fontSize: 9, fontWeight: 800, fontFamily: FONT } }
      ]
    });
    chartM.setOption(opt, full);
    if (swapped) { var el = $('chMap'); el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); }

    cancelAnimationFrame(mapRaf);
    if (startVals) {
      var t0 = performance.now(), dur = 420, from = startVals;
      (function step(now) {
        var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        chartM.setOption({ series: [{ id: 'regions', data: names.map(function (n) { var a = from[n] === undefined ? vals[n] : from[n]; return { name: n, value: a + (vals[n] - a) * e }; }) }] });
        if (p < 1) mapRaf = requestAnimationFrame(step);
      })(t0);
    }
    mapPrev = vals; mapKey = key; forceMap = false;

    /* hero overlay + map note */
    var scopeVal = eng.value(S.state, m, c.idxs, c.effType);
    $('heroPeriod').textContent = eng.periodLabel(S.year, S.quarter);
    animateValue($('heroValue'), scopeVal, function (v) { return fm(m, v); });
    $('heroSub').textContent = M[m].label + ' \u00B7 ' + scopeName(S.state) + (inState ? ' \u00B7 by district' : '') + (m === 'users' && c.idxs.length > 1 ? ' \u00B7 period end' : '');
    $('mapBack').hidden = !inState;
    var note = '';
    if (inState && info.fallback) note = D.states[S.state].name + ' has too few district shapes to draw separately, so it is shown as one area. The ranking and table still list its ' + allCount + ' districts.';
    else if (inState && allCount > drawnCount) note = drawnCount + ' of ' + allCount + ' districts drawn (' + E.nf(100 - undrawnShare, 1) + '% of ' + M[m].short.toLowerCase() + '). The rest have no boundary in the map file but appear in the ranking and table.';
    else if (inState) note = 'District boundaries are approximate (2011 base with updates).';
    $('mapNote').textContent = note; $('mapNote').style.display = note ? '' : 'none';
  }
  function stateName_(n) { return n; }
  function bindMapEvents() {
    var cm = chart('chMap');
    cm.on('click', function (p) {
      if (p.seriesType !== 'map' || S.state !== ALL) return;
      var i = stateIdx[p.name]; if (i === undefined) return;
      stopPlay(); setVal('state', i, true);
    });
    $('mapReset').addEventListener('click', function () { forceMap = true; schedule(); });
    $('mapBack').addEventListener('click', function () { stopPlay(); setVal('state', ALL, true); });
  }

  /* ---------- RANKING ---------- */
  var rankRowsCache = [];
  function rankRows(c) {
    var rows;
    if (S.level === 'district') {
      rows = eng.districtRows(S.state, c.idxs);
      if (S.state === ALL) rows.forEach(function (r) { r.label = r.name + ', ' + r.state; }); else rows.forEach(function (r) { r.label = r.name; });
    } else { rows = eng.stateRows(c.idxs, c.effType); rows.forEach(function (r) { r.label = r.name; }); }
    return eng.topBy(rows, S.metric, S.top);
  }
  function renderRank(c) {
    var m = S.metric, rows = rankRows(c); rankRowsCache = rows;
    var pal = c.pal;
    var title = S.level === 'district'
      ? 'Top ' + rows.length + ' districts' + (S.state === ALL ? ' in India' : ' in ' + D.states[S.state].name)
      : 'Top ' + rows.length + ' states and UTs';
    $('rankTitle').textContent = title;
    $('rankHint').textContent = M[m].label + ', ' + eng.periodLabel(S.year, S.quarter);
    var names = rows.map(function (r) { return r.label; });
    var grad = { type: 'linear', x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: pal[1] }, { offset: 1, color: pal[4] }] };
    chart('chRank').setOption(Object.assign(base(), {
      grid: { left: 8, right: 74, top: 6, bottom: 6, containLabel: true },
      tooltip: Object.assign({}, TT, { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(190,170,255,.08)' } },
        formatter: function (ps) { var r = rows[ps[0].dataIndex]; if (!r) return ''; return '<b>' + esc(r.label) + '</b><br>' + M[m].label + ': <b style="color:' + C.gold + '">' + fm(m, r[m]) + '</b><br><span style="color:' + C.ax + '">' +
          E.fmtCount(r.count) + ' txns &middot; ' + E.fmtInr(r.amount) + '</span>'; } }),
      xAxis: { type: 'value', show: false },
      yAxis: { type: 'category', inverse: true, data: names, axisTick: { show: false }, axisLine: { show: false },
        axisLabel: { color: C.text2, fontSize: 12.5, width: 118, overflow: 'truncate', fontFamily: FONT } },
      series: [{ type: 'bar', barWidth: '62%', data: rows.map(function (r) {
        var col = grad;
        if (S.level === 'state') { if (r.s === S.state) col = C.gold; else if (r.s === S.compare) col = C.mint; }
        return { value: r[m], itemStyle: { color: col, borderRadius: [0, 8, 8, 0] } };
      }), label: { show: true, position: 'right', color: C.text, fontSize: 12, fontWeight: 600, formatter: function (p) { return fm(m, p.value); } },
        showBackground: true, backgroundStyle: { color: C.bgBar, borderRadius: [0, 8, 8, 0] } }]
    }), true);
  }
  function bindRankEvents() {
    chart('chRank').on('click', function (p) {
      var r = rankRowsCache[p.dataIndex]; if (!r) return;
      if (S.level === 'state' || S.state === ALL) { stopPlay(); setVal('state', S.state === r.s && S.level === 'state' ? ALL : r.s, true); }
    });
  }

  /* ---------- TREND ---------- */
  function renderTrend(c) {
    var m = S.metric, t = c.effType;
    var a = eng.series(S.state, m, t), b = S.compare !== ALL ? eng.series(S.compare, m, t) : null;
    var inP = {}; c.idxs.forEach(function (i) { inP[i] = 1; });
    var col = accent();
    $('trendTitle').textContent = M[m].label + ' by quarter';
    $('trendHint').textContent = scopeName(S.state) + (b ? ' vs ' + D.states[S.compare].name + ' (right axis)' : '');
    var series = [{
      name: scopeName(S.state), type: 'bar', barWidth: '64%', yAxisIndex: 0, itemStyle: { color: col },
      data: a.map(function (v, i) { return { value: v, itemStyle: { color: inP[i] ? col : hex2rgba(col, 0.38), borderRadius: [5, 5, 0, 0] } }; }),
      markLine: { silent: true, symbol: 'none', lineStyle: { color: hex2rgba(C.gold, 0.55), type: 'dashed' }, label: { color: C.gold, fontSize: 11, formatter: 'Lockdown', position: 'insideEndTop' }, data: [{ xAxis: '2020 Q2' }] }
    }];
    if (b) series.push({ name: D.states[S.compare].name, type: 'line', yAxisIndex: 1, smooth: true, symbol: 'circle', symbolSize: 6, data: b, lineStyle: { color: C.mint, width: 3 }, itemStyle: { color: C.mint } });
    chart('chTrend').setOption(Object.assign(base(), {
      grid: { left: 8, right: b ? 8 : 12, top: 26, bottom: 4, containLabel: true },
      legend: b ? { top: 0, right: 0, textStyle: { color: C.text3 }, icon: 'roundRect' } : { show: false },
      tooltip: Object.assign({}, TT, { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: C.band } },
        formatter: function (ps) { var s = '<b>' + ps[0].axisValue + '</b>'; ps.forEach(function (p) { s += '<br>' + p.marker + ' ' + esc(p.seriesName) + ': <b>' + fm(m, p.value) + '</b>'; }); return s; } }),
      xAxis: catAxis(qLabels, { axisLabel: { color: AX, fontSize: 11, interval: 1, formatter: function (v, i) { return qShort[i]; } } }),
      yAxis: b ? [valAxis(function (v) { return fm(m, v); }), valAxis(function (v) { return fm(m, v); }, { splitLine: { show: false }, axisLabel: { color: C.mint, fontSize: 11.5, formatter: function (v) { return fm(m, v); } } })]
        : valAxis(function (v) { return fm(m, v); }),
      series: series
    }), true);
  }

  /* ---------- GROWTH ---------- */
  function renderGrowth(c) {
    var m = S.metric, t = c.effType, basisTxt = S.basis === 'yoy' ? 'year on year' : 'quarter on quarter';
    var ga = eng.growth(eng.series(S.state, m, t), S.basis);
    var gb = S.compare !== ALL ? eng.growth(eng.series(S.compare, m, t), S.basis) : null;
    $('growthTitle').textContent = 'Growth, ' + basisTxt;
    $('growthHint').textContent = M[m].label + ', ' + scopeName(S.state) + (gb ? ' vs ' + D.states[S.compare].name : '');
    var series = [{ name: scopeName(S.state), type: 'bar', barWidth: '60%', itemStyle: { color: accent() },
      data: ga.map(function (v) { return v === null ? null : { value: +v.toFixed(2), itemStyle: { color: v >= 0 ? accent() : C.rose, borderRadius: v >= 0 ? [5, 5, 0, 0] : [0, 0, 5, 5] } }; }),
      markLine: { silent: true, symbol: 'none', lineStyle: { color: C.ref2 }, label: { show: false }, data: [{ yAxis: 0 }] } }];
    if (gb) series.push({ name: D.states[S.compare].name, type: 'line', smooth: true, connectNulls: false, symbol: 'circle', symbolSize: 6, data: gb.map(function (v) { return v === null ? null : +v.toFixed(2); }), lineStyle: { color: C.mint, width: 3 }, itemStyle: { color: C.mint } });
    chart('chGrowth').setOption(Object.assign(base(), {
      grid: { left: 8, right: 12, top: 26, bottom: 4, containLabel: true },
      legend: gb ? { top: 0, right: 0, textStyle: { color: C.text3 }, icon: 'roundRect' } : { show: false },
      tooltip: Object.assign({}, TT, { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: C.band } },
        formatter: function (ps) { var s = '<b>' + ps[0].axisValue + '</b>'; ps.forEach(function (p) { s += '<br>' + p.marker + ' ' + esc(p.seriesName) + ': <b>' + (p.value === null || p.value === undefined ? 'no earlier period' : E.fmtPct(p.value, 1)) + '</b>'; }); return s; } }),
      xAxis: catAxis(qLabels, { axisLabel: { color: AX, fontSize: 11, interval: 1, formatter: function (v, i) { return qShort[i]; } }, position: 'bottom' }),
      yAxis: valAxis(function (v) { return E.nf(v) + '%'; }),
      series: series
    }), true);
  }

  /* ---------- MIX (donut) ---------- */
  function renderMix(c) {
    var mm = S.metric === 'amount' ? 'amount' : 'count', mix = eng.typeMix(S.state, c.idxs), tot = mix.reduce(function (x, r) { return x + r[mm]; }, 0);
    $('mixTitle').textContent = 'What people pay for';
    $('mixHint').textContent = (mm === 'amount' ? 'Share of payment value' : 'Share of transactions') + ' \u00B7 ' + scopeName(S.state);
    chart('chMix').setOption(Object.assign(base(), {
      tooltip: Object.assign({}, TT, { trigger: 'item', formatter: function (p) { return p.marker + ' <b>' + esc(p.name) + '</b><br>' + (mm === 'amount' ? E.fmtInr(p.value) : E.fmtCount(p.value)) + ' &middot; ' + E.nf(p.percent, 1) + '%'; } }),
      legend: { orient: 'vertical', right: 6, top: 'middle', icon: 'circle', itemGap: 12, textStyle: { color: C.text2, fontSize: 12.5, fontFamily: FONT } },
      title: { text: mm === 'amount' ? E.fmtInr(tot) : E.fmtCount(tot), subtext: mm === 'amount' ? 'total value' : 'total transactions', left: '30%', top: '41%', textAlign: 'center',
        textStyle: { color: C.text, fontFamily: 'Unbounded, sans-serif', fontSize: 17, fontWeight: 700 }, subtextStyle: { color: C.ax, fontSize: 12, fontFamily: FONT } },
      series: [{ type: 'pie', radius: ['52%', '78%'], center: ['30%', '50%'], padAngle: 2, avoidLabelOverlap: true, selectedMode: 'single', selectedOffset: 8,
        itemStyle: { borderRadius: 9, borderColor: C.panelBorder, borderWidth: 2 }, label: { show: false },
        emphasis: { scaleSize: 7, itemStyle: { shadowBlur: 24, shadowColor: 'rgba(143,92,255,.8)' } },
        data: mix.map(function (r) { return { name: r.name, value: r[mm], selected: S.type === r.t, itemStyle: { color: TYPE_COLORS[r.t % 5], opacity: (S.type === ALL || S.type === r.t) ? 1 : 0.35 } }; }),
        animationType: 'expansion' }]
    }), true);
  }
  function bindMixEvents() {
    chart('chMix').on('click', function (p) { var t = D.types.indexOf(p.name); if (t < 0) return; stopPlay(); setVal('type', S.type === t ? ALL : t, true); });
  }

  /* ---------- BRAND ---------- */
  function renderBrand(c) {
    var snap = eng.brandSnapshot(S.state, c.idxs), lastQ = D.quarters[D.meta.brandLast].l, chartB = chart('chBrand');
    if (S.brand === ALL) {
      var rows = snap.rows.slice(0, 10);
      $('brandTitle').textContent = 'Phones in use';
      $('brandHint').textContent = scopeName(S.state) + ' \u00B7 ' + D.quarters[snap.q].l + (snap.fallback ? ' (latest brand data; source stops at ' + lastQ + ')' : '');
      chartB.setOption(Object.assign(base(), {
        grid: { left: 8, right: 70, top: 6, bottom: 6, containLabel: true },
        tooltip: Object.assign({}, TT, { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: C.band } },
          formatter: function (ps) { var r = rows[ps[0].dataIndex]; return '<b>' + esc(r.name) + '</b><br>' + E.fmtCount(r.users) + ' users &middot; ' + E.nf(r.share, 1) + '% share'; } }),
        xAxis: { type: 'value', show: false },
        yAxis: { type: 'category', inverse: true, data: rows.map(function (r) { return r.name; }), axisTick: { show: false }, axisLine: { show: false }, axisLabel: { color: C.text2, fontSize: 12.5 } },
        series: [{ type: 'bar', barWidth: '58%', data: rows.map(function (r, i) { return { value: r.users, itemStyle: { color: i === 0 ? C.gold : hex2rgba(accent(), 0.9 - i * 0.05), borderRadius: [0, 8, 8, 0] } }; }),
          label: { show: true, position: 'right', color: C.text, fontSize: 12, formatter: function (p) { return E.nf(rows[p.dataIndex].share, 1) + '%'; } },
          showBackground: true, backgroundStyle: { color: C.bgBar, borderRadius: [0, 8, 8, 0] } }]
      }), true);
    } else {
      var bs = eng.brandShareSeries(S.state, S.brand), bn = D.brands[S.brand];
      $('brandTitle').textContent = bn + ': share of registered users';
      $('brandHint').textContent = scopeName(S.state) + ' \u00B7 data available to ' + lastQ;
      var cats = qLabels.slice(0, D.meta.brandLast + 1), vals = bs.slice(0, D.meta.brandLast + 1).map(function (v) { return v === null ? null : +v.toFixed(2); });
      chartB.setOption(Object.assign(base(), {
        grid: { left: 8, right: 16, top: 20, bottom: 4, containLabel: true },
        tooltip: Object.assign({}, TT, { trigger: 'axis', formatter: function (ps) { return '<b>' + ps[0].axisValue + '</b><br>' + esc(bn) + ': <b>' + (ps[0].value === null ? 'no data' : E.nf(ps[0].value, 1) + '%') + '</b>'; } }),
        xAxis: catAxis(cats, { boundaryGap: false, axisLabel: { color: AX, fontSize: 11, interval: 1, formatter: function (v, i) { return qShort[i]; } } }),
        yAxis: valAxis(function (v) { return v + '%'; }),
        series: [{ type: 'line', smooth: true, data: vals, symbol: 'circle', symbolSize: 7, lineStyle: { width: 3.5, color: C.gold }, itemStyle: { color: C.gold },
          areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: hex2rgba(C.gold, 0.38) }, { offset: 1, color: hex2rgba(C.gold, 0) }] } } }]
      }), true);
    }
  }
  function bindBrandEvents() {
    chart('chBrand').on('click', function (p) { if (S.brand !== ALL) return; var b = D.brands.indexOf(p.name); if (b >= 0) { stopPlay(); setVal('brand', b, true); } });
  }

  /* ---------- HEATMAP ---------- */
  function renderHeat(c) {
    var m = S.metric, g = eng.yearQuarterGrid(S.state, m, c.effType), pal = c.pal, inP = {};
    c.idxs.forEach(function (i) { inP[D.quarters[i].y + '-' + D.quarters[i].q] = 1; });
    var partial = c.idxs.length < NQ;
    var mx = Math.max.apply(null, g.cells.map(function (x) { return Math.sqrt(x[2]); })) || 1, mn = Math.min.apply(null, g.cells.map(function (x) { return Math.sqrt(x[2]); }));
    $('heatTitle').textContent = M[m].label + ': year by quarter';
    $('heatHint').textContent = scopeName(S.state) + (partial ? ' \u00B7 gold outline = selected period' : '');
    chart('chHeat').setOption(Object.assign(base(), {
      grid: { left: 8, right: 8, top: 8, bottom: 26, containLabel: true },
      tooltip: Object.assign({}, TT, { trigger: 'item', formatter: function (p) { return '<b>' + g.years[p.value[1]] + ' Q' + (p.value[0] + 1) + '</b><br>' + M[m].label + ': <b style="color:' + C.gold + '">' + fm(m, p.value[2]) + '</b>'; } }),
      xAxis: { type: 'category', data: ['Q1', 'Q2', 'Q3', 'Q4'], splitArea: { show: false }, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: AX, fontSize: 12.5 } },
      yAxis: { type: 'category', data: g.years.map(String), inverse: true, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: C.text2, fontSize: 12.5 } },
      visualMap: { show: false, min: mn, max: mx, dimension: 3, inRange: { color: pal } },
      series: [{ type: 'heatmap', data: g.cells.map(function (x) {
        var on = partial && inP[g.years[x[1]] + '-' + (x[0] + 1)], hiv = (Math.sqrt(x[2]) - mn) / (mx - mn || 1) > 0.55, light = theme === 'light' ? !hiv : hiv;
        return { value: [x[0], x[1], x[2], Math.sqrt(x[2])], itemStyle: { borderColor: on ? C.gold : C.panelBorder, borderWidth: 3, borderRadius: 8 }, label: { color: light ? '#1a0d38' : '#ffffff' } };
      }), label: { show: true, fontWeight: 700, fontSize: 11.5, fontFamily: FONT, formatter: function (p) { return fm(m, p.value[2]); } },
        emphasis: { itemStyle: { shadowBlur: 16, shadowColor: 'rgba(255,255,255,.5)' } } }]
    }), true);
  }

  /* ---------- SCATTER: reach vs habit ---------- */
  var scatRows = [];
  function renderScatter(c) {
    var rows = eng.stateRows(c.idxs, c.effType).filter(function (r) { return r.users > 0; }); scatRows = rows;
    var med = function (k) { var v = rows.map(function (r) { return r[k]; }).sort(function (a, b) { return a - b; }); return v[Math.floor(v.length / 2)]; };
    var maxA = Math.max.apply(null, rows.map(function (r) { return r.amount; })) || 1;
    var top = rows.slice().sort(function (a, b) { return b.amount - a.amount; }).slice(0, 4).map(function (r) { return r.s; });
    $('scatHint').textContent = 'x: registered users \u00B7 y: transactions per user \u00B7 size: value';
    var col = accent();
    chart('chScatter').setOption(Object.assign(base(), {
      grid: { left: 8, right: 70, top: 18, bottom: 26, containLabel: true },
      tooltip: Object.assign({}, TT, { trigger: 'item', formatter: function (p) { var r = rows[p.dataIndex]; return '<b>' + esc(r.name) + '</b><br>' + E.fmtCount(r.users) + ' users<br>' + E.nf(r.tpu, 1) + ' transactions per user<br>' + E.fmtInr(r.amount) + ' value'; } }),
      xAxis: valAxis(function (v) { return E.fmtCount(v); }, { type: 'log', min: 'dataMin', name: 'Registered users', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: AX, fontSize: 12 }, splitLine: { lineStyle: { color: GRID } } }),
      yAxis: valAxis(function (v) { return E.nf(v); }, { scale: true }),
      series: [{ type: 'scatter', data: rows.map(function (r) {
        var hi = r.s === S.state, cm = r.s === S.compare;
        return { value: [r.users, r.tpu], symbolSize: 10 + Math.sqrt(r.amount / maxA) * 34,
          itemStyle: { color: hi ? C.gold : cm ? C.mint : hex2rgba(col, 0.62), borderColor: hi ? C.text : cm ? C.text : hex2rgba(col, 1), borderWidth: hi || cm ? 2 : 1 },
          label: { show: hi || cm || top.indexOf(r.s) >= 0, formatter: r.name, position: 'right', color: C.text, fontSize: 11.5, fontFamily: FONT, distance: 6 } };
      }), emphasis: { scale: 1.15, label: { show: true } },
        markLine: { silent: true, symbol: 'none', lineStyle: { color: C.ref, type: 'dashed' }, label: { show: false }, data: [{ xAxis: med('users') }, { yAxis: med('tpu') }] } }]
    }), true);
  }
  function bindScatterEvents() {
    chart('chScatter').on('click', function (p) { var r = scatRows[p.dataIndex]; if (!r) return; stopPlay(); setVal('state', S.state === r.s ? ALL : r.s, true); });
  }

  /* ---------- INSIGHTS ---------- */
  var ICON = { lead: '\u2605', conc: '\u25D4', dist: '\u2316', grow: '\u2197', dip: '\u2198', cagr: '\u03A3', mix: '\u25CD', eng: '\u26A1', tick: '\u20B9' };
  function renderInsights(c) {
    var list = eng.insights({ year: S.year, quarter: S.quarter, metric: S.metric, state: S.state, type: c.effType });
    $('insights').innerHTML = list.map(function (x, i) { return '<li style="animation-delay:' + (i * 60) + 'ms"><i>' + (ICON[x.k] || '\u2022') + '</i><span>' + x.html + '</span></li>'; }).join('');
  }

  /* ---------- TABLE ---------- */
  var tblSort = { k: null, dir: -1 };
  var COLS = [['label', 'Name'], ['count', 'Transactions'], ['amount', 'Payment value'], ['users', 'Users'], ['ticket', 'Avg. ticket'], ['tpu', 'Txns / user']];
  function renderTable(c) {
    var rows = rankRowsCache.slice(), key = tblSort.k || S.metric;
    if (tblSort.k) rows.sort(function (a, b) { if (tblSort.k === 'label') return tblSort.dir * (a.label < b.label ? 1 : -1); return tblSort.dir * (a[tblSort.k] - b[tblSort.k]); });
    $('tableTitle').textContent = 'Drill-down: ' + (S.level === 'district' ? 'districts' : 'states') + ' by ' + M[S.metric].label.toLowerCase();
    var mx = Math.max.apply(null, rows.map(function (r) { return r[S.metric]; })) || 1;
    var th = $('tbl').querySelector('thead');
    th.innerHTML = '<tr>' + COLS.map(function (col) { return '<th data-k="' + col[0] + '" class="' + (col[0] === key ? 'sorted' : '') + '">' + col[1] + (col[0] === key ? (tblSort.dir === -1 || !tblSort.k ? ' \u25BE' : ' \u25B4') : '') + '</th>'; }).join('') + '</tr>';
    $('tbl').querySelector('tbody').innerHTML = rows.map(function (r) {
      return '<tr data-s="' + r.s + '" class="' + (r.s === S.state ? 'me' : '') + '"><td>' + esc(r.label) + '<span class="bar" style="width:' + Math.max(3, r[S.metric] / mx * 100).toFixed(1) + '%"></span></td>' +
        '<td>' + E.fmtCount(r.count) + '</td><td>' + E.fmtInr(r.amount) + '</td><td>' + E.fmtCount(r.users) + '</td><td>' + fm('ticket', r.ticket) + '</td><td>' + E.nf(r.tpu, 1) + '</td></tr>';
    }).join('');
  }
  function bindTableEvents() {
    $('tbl').addEventListener('click', function (e) {
      var th = e.target.closest('th');
      if (th) { var k = th.getAttribute('data-k'); if (tblSort.k === k) tblSort.dir *= -1; else { tblSort.k = k; tblSort.dir = -1; } renderTable(ctx()); return; }
      var tr = e.target.closest('tbody tr'); if (!tr) return; var s = Number(tr.getAttribute('data-s'));
      if (S.level === 'state' || S.state === ALL) { stopPlay(); setVal('state', S.state === s && S.level === 'state' ? ALL : s, true); }
    });
    $('btnCsv').addEventListener('click', function () {
      var rows = rankRowsCache, head = ['Name', 'State', 'Transactions', 'Payment value (INR)', 'Registered users', 'Avg ticket (INR)', 'Txns per user'];
      var lines = [head.join(',')].concat(rows.map(function (r) { return ['"' + r.name.replace(/"/g, '""') + '"', '"' + (r.state || r.name) + '"', r.count, Math.round(r.amount), r.users, r.ticket.toFixed(2), r.tpu.toFixed(2)].join(','); }));
      var blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'phonepe-pulse-' + S.metric + '-' + S.year + '-' + S.quarter + '.csv'; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('CSV downloaded');
    });
  }

  /* ---------- TIMELINE ---------- */
  var playTimer = null;
  function buildTicks() { $('ticks').innerHTML = years.map(function (y) { return '<span>' + y + '</span>'; }).join(''); }
  function currentIdx() { if (S.year === 'all' || S.quarter === 'all') return -1; return D.quarters.findIndex(function (q) { return q.y === S.year && q.q === S.quarter; }); }
  function syncScrub() {
    var i = currentIdx(), sc = $('scrub'), box = sc.parentNode;
    box.classList.toggle('idle', i < 0); sc.value = i < 0 ? NQ - 1 : i;
    $('scrubLabel').textContent = i < 0 ? 'All periods' : D.quarters[i].l;
  }
  function setQuarterIdx(i) { S.year = D.quarters[i].y; S.quarter = D.quarters[i].q; selects.year.el.value = String(S.year); selects.quarter.el.value = String(S.quarter); schedule(); }
  function stopPlay() { if (playTimer) { clearInterval(playTimer); playTimer = null; } $('btnPlay').classList.remove('on'); $('btnPlay').setAttribute('aria-label', 'Play quarter by quarter'); }
  function startPlay() {
    var i = currentIdx(); if (i < 0 || i >= NQ - 1) i = -1;
    $('btnPlay').classList.add('on'); $('btnPlay').setAttribute('aria-label', 'Pause');
    var step = function () { i++; if (i >= NQ) { stopPlay(); return; } setQuarterIdx(i); if (i >= NQ - 1) stopPlay(); };
    step(); playTimer = setInterval(step, 1100);
  }
  function bindTimeline() {
    $('btnPlay').addEventListener('click', function () { if (playTimer) stopPlay(); else startPlay(); });
    $('scrub').addEventListener('input', function (e) { stopPlay(); setQuarterIdx(Number(e.target.value)); });
  }

  /* ---------- URL state (shareable views, works from file://) ---------- */
  function hashString() {
    var parts = Object.keys(HASHKEYS).filter(function (k) { return S[k] !== DEFAULTS[k]; }).map(function (k) { return HASHKEYS[k] + '=' + encodeURIComponent(S[k]); });
    if (theme === 'light') parts.push('th=light');
    return parts.length ? '#' + parts.join('&') : '';
  }
  function syncHash() {
    var h = hashString();
    try { history.replaceState(null, '', location.pathname + location.search + h); } catch (e) { try { location.hash = h; } catch (e2) { /* ignore */ } }
  }
  function readHash() {
    var h = (location.hash || '').replace(/^#/, ''); if (!h) return;
    var inv = {}; Object.keys(HASHKEYS).forEach(function (k) { inv[HASHKEYS[k]] = k; });
    h.split('&').forEach(function (kv) {
      var p = kv.split('='); if (p[0] === 'th') { if (p[1] === 'light' || p[1] === 'dark') applyTheme(p[1]); return; } var k = inv[p[0]]; if (!k || p[1] === undefined) return;
      var v = parseVal(k, decodeURIComponent(p[1]));
      var ok = selects[k] && Array.prototype.some.call(selects[k].el.options, function (o) { return o.value === String(v); });
      if (ok) { S[k] = v; selects[k].el.value = String(v); }
    });
  }
  window.addEventListener('hashchange', function () {
    if (location.hash === hashString() || (!location.hash && !hashString())) return;      /* our own update */
    stopPlay(); Object.keys(DEFAULTS).forEach(function (k) { S[k] = DEFAULTS[k]; if (selects[k]) selects[k].el.value = String(DEFAULTS[k]); });
    readHash(); forceMap = true; schedule();
  });
  function copyLink() {
    syncHash(); var url = location.href;
    var done = function () { toast('Link copied. Anyone opening it sees this exact view.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, fallback); else fallback();
    function fallback() { var t = document.createElement('textarea'); t.value = url; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Copy this from the address bar'); } t.remove(); }
  }

  /* ---------- misc UI ---------- */
  function bindUI() {
    $('btnReset').addEventListener('click', function () { stopPlay(); Object.keys(DEFAULTS).forEach(function (k) { S[k] = DEFAULTS[k]; if (selects[k]) selects[k].el.value = String(DEFAULTS[k]); }); tblSort.k = null; forceMap = true; schedule(); toast('Filters reset'); });
    $('btnLink').addEventListener('click', copyLink);
    $('themeBtn').addEventListener('click', function () {
      applyTheme(theme === 'dark' ? 'light' : 'dark');
      try { localStorage.setItem('pp-theme', theme); } catch (e) { /* storage can be blocked */ }
      forceMap = true; schedule();
    });
    var side = $('side'), tg = $('filtersToggle');
    tg.addEventListener('click', function () { var o = side.classList.toggle('open'); tg.setAttribute('aria-expanded', String(o)); tg.textContent = o ? 'Close' : 'Filters'; });
    $('main').addEventListener('click', function (e) { if (side.classList.contains('open') && e.target !== tg) { side.classList.remove('open'); tg.setAttribute('aria-expanded', 'false'); tg.textContent = 'Filters'; } });
    document.addEventListener('pointermove', function (e) {
      var t = e.target.closest && e.target.closest('.card,.kpi'); if (!t) return;
      var r = t.getBoundingClientRect(); t.style.setProperty('--mx', (e.clientX - r.left) + 'px'); t.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { stopPlay(); side.classList.remove('open'); } });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stopPlay(); });
  }

  /* ---------- boot ---------- */
  try {
    ech.registerMap('india', G);
    var saved = null; try { saved = localStorage.getItem('pp-theme'); } catch (e) { /* ignore */ }
    applyTheme(saved === 'light' ? 'light' : 'dark');
    buildControls(); readHash(); buildKPIs(); buildTicks(); bindUI(); bindTimeline(); bindTableEvents();
    renderAll();
    bindMapEvents(); bindRankEvents(); bindMixEvents(); bindBrandEvents(); bindScatterEvents();
    setTimeout(function () { var sp = $('splash'); sp.classList.add('gone'); setTimeout(function () { sp.remove(); }, 1000); }, REDUCED ? 50 : 1100);
    window.__PP = { S: S, eng: eng, charts: charts, setVal: setVal };
  } catch (err) {
    console.error(err);
    showFatal('<b>The dashboard hit an error while starting.</b><br>' + esc(err && err.message ? err.message : err) + '<br>Try a hard refresh (Ctrl+Shift+R). If it continues, open the browser console (F12) and share the message.');
  }
})();
