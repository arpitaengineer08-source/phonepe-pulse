// Run: node scripts/test_engine.js   (checks engine numbers against hand-computed truths)
global.window = {}; require('../assets/data.js');
const E = require('../assets/engine.js'); const e = E.create(window.PP_DATA);
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('ok  ', m); };
const all = e.periodIdx('all','all');
ok(all.length === 20, '20 quarters');
const a22 = e.value(-1,'count', e.periodIdx(2022,4), -1);
ok(a22 === 12031197446, '2022 Q4 national count = 12,031,197,446 (got ' + a22 + ')');
ok(Math.round(e.value(-1,'amount', e.periodIdx(2022,4), -1)/1e9) === 18915, '2022 Q4 value ~ 18,915 bn');
ok(e.value(-1,'users', e.periodIdx(2022,'all'), -1) === 433946553, 'users for year 2022 = Q4 stock, not sum');
ok(e.value(-1,'users', all, -1) === 433946553, 'users for all periods = last quarter');
const yoy = e.growth(e.series(-1,'count',-1),'yoy');
ok(yoy.slice(0,4).every(v=>v===null) && yoy[4] > 0, 'YoY null for first 4 quarters');
const qoq = e.growth(e.series(-1,'count',-1),'qoq');
ok(qoq[9] < 0, '2020 Q2 shows QoQ dip (' + qoq[5 + 0].toFixed(1) + ' / idx9 ' + qoq[9].toFixed(1) + ')');
ok(Number.isFinite(e.cagr(-1,'count',-1)), 'CAGR finite: ' + e.cagr(-1,'count',-1).toFixed(1) + '%');
ok(e.brandSnapshot(-1, e.periodIdx(2022,4)).fallback === true, 'brand falls back after 2022 Q1');
ok(e.brandSnapshot(-1, e.periodIdx(2021,4)).fallback === false, 'brand ok for 2021');
// no NaN / Infinity anywhere across every state x metric x type
let bad = 0;
for (let s=-1;s<e.NS;s++) for (const m of Object.keys(E.METRICS)) for (let t=-1;t<e.NT;t++) {
  e.series(s,m,t).forEach(v => { if (!Number.isFinite(v)) bad++; });
  e.growth(e.series(s,m,t),'yoy').forEach(v => { if (v!==null && !Number.isFinite(v)) bad++; });
}
ok(bad === 0, 'no NaN/Infinity in any series (bad=' + bad + ')');
// district sums reconcile with state totals
const ds = e.districtRows(-1, e.periodIdx(2022,'all')).reduce((x,r)=>x+r.count,0);
const ss = e.value(-1,'count', e.periodIdx(2022,'all'), -1);
ok(Math.abs(ds-ss) < 1, 'district total == state total (' + ds + ' vs ' + ss + ')');
const ins = e.insights({year:'all',quarter:'all',metric:'amount',state:-1,type:-1});
ok(ins.length >= 5, 'insights generated: ' + ins.length); ins.forEach(i => console.log('   -', i.html.replace(/<[^>]+>/g,'')));
['count','amount','users','ticket','tpu','vpu'].forEach(m => console.log(m, E.fmtMetric(m, e.value(-1,m,e.periodIdx(2022,4),-1))));
process.exit(fail ? 1 : 0);
