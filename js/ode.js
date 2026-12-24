// Етап 4. Ядро ЛР №3 (без DOM): парсер виразів, патерн Strategy (Ейлер, Хойн, РК4), задача Коші, дослідження порядку, ЛВ.
(function (g) {
  // ---------- Парсер виразів (без eval): + − * / ^, функції, константи pi, e, змінні x, y (t = x) ----------
  const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, tg: Math.tan, exp: Math.exp, ln: Math.log, log: Math.log, sqrt: Math.sqrt, abs: Math.abs,
    asin: Math.asin, acos: Math.acos, atan: Math.atan, arctg: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh };
  const CONST = { pi: Math.PI, e: Math.E };
  function compileExpr(src) {
    const toks = []; const re = /\s*(?:(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)|([A-Za-z_][A-Za-z_0-9]*)|(.))/y; let m, pos = 0;
    src = String(src).replace(/,/g, '.').replace(/[−–]/g, '-').replace(/[×·]/g, '*');
    while (pos < src.length && (re.lastIndex = pos, m = re.exec(src))) { pos = re.lastIndex; if (m[1] !== undefined) toks.push({ t: 'n', v: +m[1] }); else if (m[2]) toks.push({ t: 'id', v: m[2].toLowerCase() }); else if (m[3] && m[3].trim()) toks.push({ t: 'op', v: m[3] }); }
    let i = 0; const peek = () => toks[i], eat = v => { if (peek() && peek().t === 'op' && peek().v === v) { i++; return true; } return false; };
    const fail = msg => { throw new Error(msg); };
    function expr() { let a = term(); for (;;) { if (eat('+')) { const l = a, r = term(); a = (x, y) => l(x, y) + r(x, y); } else if (eat('-')) { const l = a, r = term(); a = (x, y) => l(x, y) - r(x, y); } else return a; } }
    function term() { let a = unary(); for (;;) { if (eat('*')) { const l = a, r = unary(); a = (x, y) => l(x, y) * r(x, y); } else if (eat('/')) { const l = a, r = unary(); a = (x, y) => l(x, y) / r(x, y); } else return a; } }
    function unary() { if (eat('-')) { const a = unary(); return (x, y) => -a(x, y); } if (eat('+')) return unary(); return power(); }
    function power() { const b = primary(); if (eat('^')) { const e = unary(); return (x, y) => Math.pow(b(x, y), e(x, y)); } return b; }
    function primary() {
      const t = peek(); if (!t) fail('Несподіваний кінець виразу');
      if (t.t === 'n') { i++; const v = t.v; return () => v; }
      if (t.t === 'id') { i++;
        if (eat('(')) { const f = FN[t.v]; if (!f) fail(`Невідома функція «${t.v}»`); const a = expr(); if (!eat(')')) fail('Очікується «)»'); return (x, y) => f(a(x, y)); }
        if (t.v === 'x' || t.v === 't') return x => x; if (t.v === 'y') return (x, y) => y;
        if (t.v in CONST) { const v = CONST[t.v]; return () => v; }
        fail(`Невідомий ідентифікатор «${t.v}» (дозволено x, y, pi, e). Для множення використовуйте «*», напр. 2*x`); }
      if (t.t === 'op' && t.v === '(') { i++; const a = expr(); if (!eat(')')) fail('Очікується «)»'); return a; }
      fail(`Неочікуваний символ «${t.v}»`);
    }
    const f = expr(); if (i < toks.length) fail(`Неочікуваний символ «${toks[i].v}»`); return f;
  }

  // ---------- Патерн Strategy: інтерфейс кроку методу ----------
  class Strategy {
    constructor(id, name, order) { this.id = id; this.name = name; this.order = order; }
    step(f, x, y, h) { throw new Error('step() не реалізовано'); }           // → { y: нове значення, stages: проміжні точки }
    amplification(z) { throw new Error('amplification() не реалізовано'); }   // функція стійкості R(z), z = hλ
  }
  const addv = (a, b, c) => a.map((v, i) => v + c * b[i]);
  class Euler extends Strategy {
    constructor() { super('euler', 'Ейлер', 1); }
    step(f, x, y, h) { const k = f(x, y); return { y: addv(y, k, h), stages: [{ x, y, k, name: 'k₁' }] }; }
    amplification(z) { return 1 + z; }
  }
  class Heun extends Strategy {   // модифікований метод Ейлера (Хойна): предиктор–коректор
    constructor() { super('heun', 'Хойн', 2); }
    step(f, x, y, h) { const k1 = f(x, y), yp = addv(y, k1, h), k2 = f(x + h, yp);
      return { y: y.map((v, i) => v + h / 2 * (k1[i] + k2[i])), stages: [{ x, y, k: k1, name: 'k₁' }, { x: x + h, y: yp, k: k2, name: 'k₂' }] }; }
    amplification(z) { return 1 + z + z * z / 2; }
  }
  class RK4 extends Strategy {
    constructor() { super('rk4', 'Рунге–Кутта 4', 4); }
    step(f, x, y, h) {
      const y2 = addv(y, f(x, y), h / 2), k1 = f(x, y), p2 = addv(y, k1, h / 2), k2 = f(x + h / 2, p2), p3 = addv(y, k2, h / 2), k3 = f(x + h / 2, p3), p4 = addv(y, k3, h), k4 = f(x + h, p4);
      return { y: y.map((v, i) => v + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])),
        stages: [{ x, y, k: k1, name: 'k₁' }, { x: x + h / 2, y: p2, k: k2, name: 'k₂' }, { x: x + h / 2, y: p3, k: k3, name: 'k₃' }, { x: x + h, y: p4, k: k4, name: 'k₄' }] };
    }
    amplification(z) { return 1 + z + z * z / 2 + z ** 3 / 6 + z ** 4 / 24; }
  }
  const registry = { map: new Map(),
    register(s) { this.map.set(s.id, s); return this; }, unregister(id) { this.map.delete(id); }, get(id) { return this.map.get(id); }, list() { return [...this.map.values()]; } };
  [new Euler(), new Heun(), new RK4()].forEach(s => registry.register(s));

  // ---------- Контекст: інтегрування ----------
  function integrate(strategy, F, x0, Y0, xEnd, n, record) {
    const h = (xEnd - x0) / n, xs = new Float64Array(n + 1), Y = [Y0.slice()], steps = []; xs[0] = x0;
    let y = Y0.slice();
    for (let i = 0; i < n; i++) { const r = strategy.step(F, x0 + i * h, y, h); y = r.y; xs[i + 1] = i + 1 === n ? xEnd : x0 + (i + 1) * h; Y.push(y); if (record) steps.push(r.stages); }
    return { xs, Y, y: Float64Array.from(Y, p => p[0]), steps, h, n };
  }
  function makeProblem(c) {
    const fe = compileExpr(c.f), ee = c.exact ? compileExpr(c.exact) : null;
    return { name: c.name || ('y′ = ' + c.f), fSrc: c.f, exactSrc: c.exact || '', x0: c.x0, y0: c.y0, xEnd: c.xEnd, dim: 1,
      f: (x, y) => fe(x, y), exact: ee ? x => ee(x, 0) : null, F: (x, Y) => [fe(x, Y[0])] };
  }
  const solve = (strategy, P, n, record) => integrate(strategy, P.F, P.x0, [P.y0], P.xEnd, n, record);

  // Еталон, якщо точного розв'язку немає: РК4 з кроком у ~400 разів меншим (вузли збігаються з вузлами n)
  function reference(P, n) { const N = n * Math.ceil(2400 / n), r = integrate(registry.get('rk4'), P.F, P.x0, [P.y0], P.xEnd, N), k = N / n; return Float64Array.from({ length: n + 1 }, (_, i) => r.y[i * k]); }
  function exactAt(P, sol) { return P.exact ? Float64Array.from(sol.xs, P.exact) : reference(P, sol.n); }
  function errors(P, sol) { const ex = exactAt(P, sol), err = Float64Array.from(sol.y, (v, i) => Math.abs(ex[i] - v));
    return { ex, err, max: Math.max(...err), end: err[err.length - 1] }; }
  function curve(P, m = 300) { const xs = Array.from({ length: m + 1 }, (_, i) => P.x0 + (P.xEnd - P.x0) * i / m);
    if (P.exact) return xs.map(x => [x, P.exact(x)]); const r = integrate(registry.get('rk4'), P.F, P.x0, [P.y0], P.xEnd, m * 8); return xs.map((x, i) => [x, r.y[i * 8]]); }

  // Дослідження порядку: e(h)/e(h/2) для послідовності n, 2n, 4n …
  function orderStudy(P, ids, ns) {
    const out = {};
    for (const id of ids) { const o = { ns, maxErr: [], endErr: [], ratioMax: [], ratioEnd: [] };
      for (const n of ns) { const e = errors(P, solve(registry.get(id), P, n)); o.maxErr.push(e.max); o.endErr.push(e.end); }
      for (let i = 1; i < ns.length; i++) { o.ratioMax.push(o.maxErr[i - 1] / o.maxErr[i]); o.ratioEnd.push(o.endErr[i - 1] / o.endErr[i]); }
      out[id] = o; }
    return out;
  }
  const now = typeof performance !== 'undefined' ? () => performance.now() : () => Number(process.hrtime.bigint()) / 1e6;
  function timeIt(fn, minMs = 30) { for (let w = 0; w < 20; w++) fn(); let reps = 0; const t0 = now(); let t1; do { fn(); reps++; t1 = now(); } while (t1 - t0 < minMs); return (t1 - t0) / reps; }

  function toCSV(P, n, ids) {
    const sols = ids.map(id => solve(registry.get(id), P, n)), es = sols.map(s => errors(P, s)), ex = es[0].ex;
    const rows = ['x;y_exact;' + ids.map(i => 'y_' + i).join(';') + ';' + ids.map(i => 'err_' + i).join(';')];
    for (let i = 0; i <= n; i++) rows.push([sols[0].xs[i], ex[i], ...sols.map(s => s.y[i]), ...es.map(e => e.err[i])].join(';'));
    return rows.join('\n');
  }

  // ---------- Бонус: Лотка–Вольтерри x' = αx − βxy, y' = −γy + δxy ----------
  function lotkaVolterra(p) { const { alpha: a, beta: b, gamma: c, delta: d } = p;
    return { F: (t, Y) => [a * Y[0] - b * Y[0] * Y[1], -c * Y[1] + d * Y[0] * Y[1]], equilibrium: [c / d, a / b],
      H: Y => d * Y[0] - c * Math.log(Y[0]) + b * Y[1] - a * Math.log(Y[1]) }; }   // інтеграл руху

  const VARIANT10 = makeProblem({ name: 'Варіант 10: y′ = x² − y', f: 'x^2 - y', x0: 0, y0: 0, xEnd: 2, exact: 'x^2 - 2*x + 2 - 2*exp(-x)' });
  const STABILITY = makeProblem({ name: 'Стійкість: y′ = −20y', f: '-20*y', x0: 0, y0: 1, xEnd: 1, exact: 'exp(-20*x)' });
  const api = { compileExpr, Strategy, Euler, Heun, RK4, registry, integrate, makeProblem, solve, reference, errors, curve, orderStudy, timeIt, toCSV, lotkaVolterra, VARIANT10, STABILITY };
  if (typeof module !== 'undefined') module.exports = api; else g.ODE = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
