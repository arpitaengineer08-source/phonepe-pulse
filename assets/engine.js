/* PhonePe Pulse dashboard - calculation engine (no DOM, testable in node).
 *
 * Rules baked in here (the usual places dashboards go wrong):
 *  - Transactions / value are FLOWS  -> summed across the selected quarters.
 *  - Registered users are a STOCK    -> value at the END of the period, never summed.
 *  - Ratios (ticket size, txns/user) -> computed from totals, never averaged.
 *  - Growth with no baseline         -> null (rendered as a gap), never 0 or Infinity.
 */
(function (root) {
  'use strict';

  var METRICS = {
    amount: { label: 'Payment value',            short: 'Value',         stock: false, kind: 'inr'    },
    count:  { label: 'Transactions',             short: 'Transactions',  stock: false, kind: 'count'  },
    users:  { label: 'Registered users',         short: 'Users',         stock: true,  kind: 'count'  },
    ticket: { label: 'Avg. ticket size',         short: 'Ticket size',   stock: false, kind: 'inrFull'},
    tpu:    { label: 'Transactions per user',    short: 'Txns / user',   stock: false, kind: 'ratio'  },
    vpu:    { label: 'Payment value per user',   short: 'Value / user',  stock: false, kind: 'inrFull'}
  };

  /* ---------- formatting (Indian units) ---------- */
  function nf(v, d) { return Number(v).toLocaleString('en-IN', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function fmtCount(v) {
    if (!isFinite(v)) return '-';
    var a = Math.abs(v);
    if (a >= 1e7) return nf(v / 1e7, a >= 1e9 ? 0 : 2) + ' Cr';
    if (a >= 1e5) return nf(v / 1e5, 2) + ' L';
    if (a >= 1e3) return nf(v / 1e3, 1) + ' K';
    return nf(v);
  }
  function fmtInr(v) {
    if (!isFinite(v)) return '-';
    var a = Math.abs(v);
    if (a >= 1e12) return '\u20B9' + nf(v / 1e12, 2) + ' L Cr';
    if (a >= 1e7) return '\u20B9' + nf(v / 1e7, a >= 1e9 ? 0 : 1) + ' Cr';
    if (a >= 1e5) return '\u20B9' + nf(v / 1e5, 2) + ' L';
    return '\u20B9' + nf(v);
  }
  function fmtMetric(metric, v) {
    if (v === null || v === undefined || !isFinite(v)) return '-';
    var k = METRICS[metric].kind;
    if (k === 'inr') return fmtInr(v);
    if (k === 'inrFull') return v >= 1e5 ? fmtInr(v) : '\u20B9' + nf(v);
    if (k === 'ratio') return nf(v, 1);
    return fmtCount(v);
  }
  function fmtPct(v, d) {
    if (v === null || v === undefined || !isFinite(v)) return '-';
    return (v > 0 ? '+' : '') + nf(v, d === undefined ? 1 : d) + '%';
  }

  function create(D) {
    var NQ = D.quarters.length, NT = D.types.length, NB = D.brands.length, NS = D.states.length;
    var ALL = -1;

    /* period -> list of quarter indexes */
    function periodIdx(year, quarter) {
      var out = [];
      for (var i = 0; i < NQ; i++) {
        var q = D.quarters[i];
        if ((year === 'all' || q.y === +year) && (quarter === 'all' || q.q === +quarter)) out.push(i);
      }
      return out;
    }

    /* raw totals for a set of states over a set of quarters */
    function agg(states, idxs, type) {
      var count = 0, amount = 0, users = 0, i, j, s, t;
      var last = idxs[idxs.length - 1];
      for (j = 0; j < states.length; j++) {
        s = states[j];
        for (i = 0; i < idxs.length; i++) {
          var base = idxs[i] * NT;
          if (type === ALL) { for (t = 0; t < NT; t++) { count += D.txC[s][base + t]; amount += D.txA[s][base + t]; } }
          else { count += D.txC[s][base + type]; amount += D.txA[s][base + type]; }
        }
        users += D.users[s][last];
      }
      return { count: count, amount: amount, users: users };
    }

    function derive(a, metric) {
      switch (metric) {
        case 'count':  return a.count;
        case 'amount': return a.amount;
        case 'users':  return a.users;
        case 'ticket': return a.count > 0 ? a.amount / a.count : 0;
        case 'tpu':    return a.users > 0 ? a.count / a.users : 0;
        case 'vpu':    return a.users > 0 ? a.amount / a.users : 0;
      }
      return 0;
    }

    function allStates() { var r = []; for (var i = 0; i < NS; i++) r.push(i); return r; }
    function scope(s) { return s === ALL ? allStates() : [s]; }

    /* value of a metric for a scope over a period */
    function value(s, metric, idxs, type) { return derive(agg(scope(s), idxs, type), metric); }

    /* quarterly series (20 points) */
    function series(s, metric, type) {
      var out = [], st = scope(s);
      for (var q = 0; q < NQ; q++) out.push(derive(agg(st, [q], type), metric));
      return out;
    }

    /* growth series. basis: 'yoy' (lag 4) or 'qoq' (lag 1). null where no baseline */
    function growth(vals, basis) {
      var lag = basis === 'qoq' ? 1 : 4;
      return vals.map(function (v, i) {
        if (i < lag) return null;
        var b = vals[i - lag];
        return b > 0 ? (v - b) / b * 100 : null;
      });
    }

    /* compound annual growth between first and last full calendar year */
    function cagr(s, metric, type) {
      var y0 = D.quarters[0].y, y1 = D.quarters[NQ - 1].y;
      var a = value(s, metric, periodIdx(y0, 'all'), type);
      var b = value(s, metric, periodIdx(y1, 'all'), type);
      if (!(a > 0) || !(b > 0)) return null;
      return (Math.pow(b / a, 1 / (y1 - y0)) - 1) * 100;
    }

    /* comparison period for the KPI deltas */
    function prevPeriod(year, quarter) {
      var cur = periodIdx(year, quarter), prev, label;
      if (year === 'all' && quarter === 'all') {
        var ly = D.quarters[NQ - 1].y;
        return { cur: periodIdx(ly, 'all'), prev: periodIdx(ly - 1, 'all'), label: ly + ' vs ' + (ly - 1), forced: true };
      }
      if (year === 'all') {
        var ly2 = D.quarters[NQ - 1].y;
        return { cur: periodIdx(ly2, quarter), prev: periodIdx(ly2 - 1, quarter), label: 'Q' + quarter + ' ' + ly2 + ' vs ' + (ly2 - 1), forced: true };
      }
      prev = periodIdx(+year - 1, quarter);
      label = (quarter === 'all' ? '' : 'Q' + quarter + ' ') + year + ' vs ' + (+year - 1);
      return { cur: cur, prev: prev, label: label, forced: false };
    }

    /* ---- per-state table for a period ---- */
    function stateRows(idxs, type) {
      var rows = [];
      for (var s = 0; s < NS; s++) {
        var a = agg([s], idxs, type);
        rows.push({ s: s, name: D.states[s].name, count: a.count, amount: a.amount, users: a.users,
          ticket: derive(a, 'ticket'), tpu: derive(a, 'tpu'), vpu: derive(a, 'vpu') });
      }
      return rows;
    }

    /* ---- district rows. District data has no transaction-type split ---- */
    function districtRows(stateFilter, idxs) {
      var rows = [], last = idxs[idxs.length - 1];
      for (var k = 0; k < D.dists.length; k++) {
        var d = D.dists[k];
        if (stateFilter !== ALL && d.s !== stateFilter) continue;
        var c = 0, a = 0;
        for (var i = 0; i < idxs.length; i++) { c += d.c[idxs[i]]; a += d.a[idxs[i]]; }
        var u = d.u[last];
        rows.push({ s: d.s, name: d.n, state: D.states[d.s].name, count: c, amount: a, users: u,
          ticket: c > 0 ? a / c : 0, tpu: u > 0 ? c / u : 0, vpu: u > 0 ? a / u : 0 });
      }
      return rows;
    }

    function topBy(rows, metric, n) {
      return rows.slice().sort(function (x, y) { return y[metric] - x[metric]; }).slice(0, n);
    }

    /* ---- transaction-type mix ---- */
    function typeMix(s, idxs) {
      var st = scope(s), out = [];
      for (var t = 0; t < NT; t++) {
        var c = 0, a = 0;
        for (var j = 0; j < st.length; j++) for (var i = 0; i < idxs.length; i++) {
          c += D.txC[st[j]][idxs[i] * NT + t]; a += D.txA[st[j]][idxs[i] * NT + t];
        }
        out.push({ t: t, name: D.types[t], count: c, amount: a });
      }
      return out;
    }

    /* ---- device brands. Source data stops at brandLast; fall back gracefully ---- */
    function brandSnapshot(s, idxs) {
      var wanted = idxs[idxs.length - 1], q = Math.min(wanted, D.meta.brandLast);
      var st = scope(s), totals = new Array(NB).fill(0), b, j;
      for (j = 0; j < st.length; j++) for (b = 0; b < NB; b++) totals[b] += D.brandU[st[j]][q * NB + b];
      var sum = totals.reduce(function (x, y) { return x + y; }, 0);
      var rows = totals.map(function (v, i) { return { b: i, name: D.brands[i], users: v, share: sum > 0 ? v / sum * 100 : 0 }; })
        .filter(function (r) { return r.users > 0; }).sort(function (x, y) { return y.users - x.users; });
      return { q: q, fallback: q !== wanted, rows: rows, total: sum };
    }
    function brandShareSeries(s, brandIdx) {
      var st = scope(s), out = [];
      for (var q = 0; q <= D.meta.brandLast; q++) {
        var tot = 0, me = 0;
        for (var j = 0; j < st.length; j++) for (var b = 0; b < NB; b++) {
          var v = D.brandU[st[j]][q * NB + b]; tot += v; if (b === brandIdx) me += v;
        }
        out.push(tot > 0 ? me / tot * 100 : null);
      }
      while (out.length < NQ) out.push(null);
      return out;
    }

    /* ---- seasonality grid: years x quarters ---- */
    function yearQuarterGrid(s, metric, type) {
      var vals = series(s, metric, type), years = [], cells = [];
      D.quarters.forEach(function (q, i) {
        var yi = years.indexOf(q.y); if (yi < 0) { years.push(q.y); yi = years.length - 1; }
        cells.push([q.q - 1, yi, vals[i]]);
      });
      return { years: years, cells: cells };
    }

    /* ---- plain-language insights ---- */
    function insights(ctx) {
      var out = [], idxs = periodIdx(ctx.year, ctx.quarter), m = ctx.metric, M = METRICS[m];
      var rows = stateRows(idxs, ctx.type);
      var ranked = rows.slice().sort(function (a, b) { return b[m] - a[m]; });
      var flowOrUsers = (m === 'count' || m === 'amount' || m === 'users');
      var total = rows.reduce(function (x, r) { return x + r[m]; }, 0);
      var perLabel = periodLabel(ctx.year, ctx.quarter);

      if (ctx.state === ALL) {
        var top = ranked[0];
        out.push({ k: 'lead', html: '<b>' + top.name + '</b> leads on ' + M.label.toLowerCase() + ' in ' + perLabel + ' with ' + fmtMetric(m, top[m]) +
          (flowOrUsers && total > 0 ? ' (' + nf(top[m] / total * 100, 1) + '% of India)' : '') + '.' });
        if (flowOrUsers && total > 0) {
          var t5 = ranked.slice(0, 5).reduce(function (x, r) { return x + r[m]; }, 0);
          out.push({ k: 'conc', html: 'The top 5 states hold <b>' + nf(t5 / total * 100, 1) + '%</b> of the total: ' +
            ranked.slice(0, 5).map(function (r) { return r.name; }).join(', ') + '.' });
        }
      } else {
        var rk = ranked.findIndex(function (r) { return r.s === ctx.state; });
        var me = rows[ctx.state];
        out.push({ k: 'lead', html: '<b>' + D.states[ctx.state].name + '</b> ranks <b>#' + (rk + 1) + ' of ' + NS + '</b> on ' + M.label.toLowerCase() + ' with ' + fmtMetric(m, me[m]) +
          (flowOrUsers && total > 0 ? ' (' + nf(me[m] / total * 100, 1) + '% of India)' : '') + '.' });
        var dr = topBy(districtRows(ctx.state, idxs), m === 'users' ? 'users' : (m === 'count' ? 'count' : (m === 'amount' ? 'amount' : m)), 1)[0];
        if (dr) out.push({ k: 'dist', html: 'Top district: <b>' + dr.name + '</b> at ' + fmtMetric(m, dr[m]) + '.' });
      }

      /* fastest riser - needs a meaningful base, otherwise tiny states win with silly percentages */
      var pp = prevPeriod(ctx.year, ctx.quarter);
      if (pp.prev.length && (m === 'count' || m === 'amount' || m === 'users')) {
        var a0 = stateRows(pp.prev, ctx.type), a1 = stateRows(pp.cur, ctx.type);
        var baseTotal = a0.reduce(function (x, r) { return x + r[m]; }, 0), best = null;
        a0.forEach(function (r, i) {
          if (r[m] >= baseTotal * 0.003) {
            var g = (a1[i][m] - r[m]) / r[m] * 100;
            if (!best || g > best.g) best = { name: r.name, g: g };
          }
        });
        if (best) out.push({ k: 'grow', html: 'Fastest riser (' + pp.label + '): <b>' + best.name + '</b> at <b>' + fmtPct(best.g, 0) + '</b>. States with under 0.3% of the base are excluded so tiny numbers do not distort it.' });
      }

      /* national story: pandemic dip, CAGR, peak */
      var sv = series(ctx.state, m, ctx.type), g = growth(sv, 'qoq'), dips = [];
      if (!M.stock) g.forEach(function (v, i) { if (v !== null && v < 0) dips.push(D.quarters[i].l + ' (' + fmtPct(v, 1) + ')'); });
      if (dips.length) out.push({ k: 'dip', html: 'Quarter-on-quarter dips in ' + (ctx.state === ALL ? 'India' : D.states[ctx.state].name) + ': <b>' + dips.slice(0, 3).join(', ') + '</b>' + (dips.length > 3 ? ' and ' + (dips.length - 3) + ' more' : '') + '.' });
      else if (!M.stock) out.push({ k: 'dip', html: 'No quarter-on-quarter decline for this selection: growth was continuous.' });
      var cg = cagr(ctx.state, m, ctx.type);
      if (cg !== null) out.push({ k: 'cagr', html: 'Compound annual growth ' + D.quarters[0].y + '-' + D.quarters[NQ - 1].y + ': <b>' + fmtPct(cg, 1) + '</b> a year.' });

      /* mix + engagement */
      var mix = typeMix(ctx.state, idxs).sort(function (a, b) { return b.count - a.count; });
      var mixTot = mix.reduce(function (x, r) { return x + r.count; }, 0);
      if (mixTot > 0 && ctx.type === ALL) out.push({ k: 'mix', html: '<b>' + mix[0].name + '</b> is the largest payment type by volume, at ' + nf(mix[0].count / mixTot * 100, 1) + '% of transactions.' });
      if (ctx.state === ALL) {
        var eng = rows.slice().filter(function (r) { return r.users > 100000; }).sort(function (a, b) { return b.tpu - a.tpu; })[0];
        var tk = rows.slice().filter(function (r) { return r.count > 0; }).sort(function (a, b) { return b.ticket - a.ticket; })[0];
        if (eng) out.push({ k: 'eng', html: 'Most engaged users: <b>' + eng.name + '</b> averages ' + nf(eng.tpu, 1) + ' transactions per registered user.' });
        if (tk) out.push({ k: 'tick', html: 'Biggest average payment: <b>' + tk.name + '</b> at ' + fmtMetric('ticket', tk.ticket) + ' per transaction.' });
      }
      return out;
    }

    function periodLabel(year, quarter) {
      if (year === 'all' && quarter === 'all') return D.meta.first + ' to ' + D.meta.last;
      if (year === 'all') return 'Q' + quarter + ' of every year';
      if (quarter === 'all') return String(year);
      return year + ' Q' + quarter;
    }

    return {
      D: D, ALL: ALL, NQ: NQ, NT: NT, NB: NB, NS: NS,
      periodIdx: periodIdx, agg: agg, derive: derive, value: value, series: series, growth: growth, cagr: cagr,
      prevPeriod: prevPeriod, stateRows: stateRows, districtRows: districtRows, topBy: topBy, typeMix: typeMix,
      brandSnapshot: brandSnapshot, brandShareSeries: brandShareSeries, yearQuarterGrid: yearQuarterGrid,
      insights: insights, periodLabel: periodLabel
    };
  }

  var api = { create: create, METRICS: METRICS, fmtCount: fmtCount, fmtInr: fmtInr, fmtMetric: fmtMetric, fmtPct: fmtPct, nf: nf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PPEngine = api;
})(typeof window !== 'undefined' ? window : this);
