// Порівняльний аналіз: node tests/study.js → tests/results.json (для звіту) + export_for_scipy.json
const fs = require('fs'), ODE = require('../js/ode.js'), R = ODE.registry, V = ODE.VARIANT10, ids = ['euler', 'heun', 'rk4'], out = { table: {}, order: {}, stab: {}, lv: {} }, exp = [];
for (const n of [5, 10, 20]) { out.table[n] = {}; const row = { n, xs: null, exact: null };
  for (const id of ids) { const sol = ODE.solve(R.get(id), V, n), e = ODE.errors(V, sol);
    out.table[n][id] = { max: e.max, end: e.end, ms: ODE.timeIt(() => ODE.solve(R.get(id), V, n), 40) }; row.xs = Array.from(sol.xs); row.exact = Array.from(e.ex); row[id] = Array.from(sol.y); }
  exp.push(row); }
out.order = ODE.orderStudy(V, ids, [5, 10, 20, 40, 80, 160, 320]);
for (const n of [5, 10, 20, 40]) { const h = 1 / n, z = -20 * h; out.stab[n] = { h, z, R: Object.fromEntries(ids.map(id => [id, R.get(id).amplification(z)])),
  last: Object.fromEntries(ids.map(id => { const s = ODE.solve(R.get(id), ODE.STABILITY, n); return [id, { y: Array.from(s.y), max: Math.max(...s.y.map(Math.abs)), end: s.y[n] }]; })) }; }
const lv = ODE.lotkaVolterra({ alpha: 1, beta: 0.1, gamma: 1.5, delta: 0.075 }), H0 = lv.H([10, 5]);
for (const id of ['euler', 'heun', 'rk4']) { const r = ODE.integrate(R.get(id), lv.F, 0, [10, 5], 30, 3000); out.lv[id] = Math.max(...r.Y.map(p => Math.abs(lv.H(p) / H0 - 1))); }
fs.writeFileSync(__dirname + '/results.json', JSON.stringify(out, null, 1)); fs.writeFileSync(__dirname + '/export_for_scipy.json', JSON.stringify(exp));
console.log('n\tметод\tmax|e|\te(кінець)\tчас, мс'); for (const n of [5, 10, 20]) for (const id of ids) { const t = out.table[n][id]; console.log([n, id, t.max.toExponential(3), t.end.toExponential(3), t.ms.toFixed(4)].join('\t')); }
console.log('\nВідношення e(h)/e(h/2) за max-похибкою (5→10, 10→20, 20→40, …):'); ids.forEach(id => console.log(id, out.order[id].ratioMax.map(v => v.toFixed(3)).join('  ')));
console.log('\nСтійкість Ейлера y\'=-20y:'); for (const n of [5, 10, 20]) console.log(n, 'R=' + out.stab[n].R.euler.toFixed(3), out.stab[n].last.euler.y.map(v => +v.toPrecision(4)).join(', '));
console.log('\nЛВ дрейф H:', out.lv);
