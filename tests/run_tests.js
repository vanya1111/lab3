// Етап 5 (TDD: тести написано ДО реалізації). Запуск: node tests/run_tests.js
const ODE = require('../js/ode.js');
let fail = 0, total = 0; const ok = (c, m) => { total++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const near = (a, b, tol = 1e-12) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const V = ODE.VARIANT10, R = ODE.registry, S = id => R.get(id);

// --- Парсер виразів ---
{ const ev = (s, x = 0, y = 0) => ODE.compileExpr(s)(x, y);
  ok(near(ev('-x^2', 3), -9), 'Парсер: -x^2 = -(x^2)');
  ok(ev('2^3^2') === 512, 'Парсер: ^ правоасоціативний, 2^3^2 = 512');
  ok(near(ev('x^2 - y', 3, 4), 5), 'Парсер: x^2 - y');
  ok(near(ev('1 - 10*(y - x)', 1, 2), -9), 'Парсер: 1 - 10*(y - x)');
  ok(near(ev('exp(-x) + sin(pi/2) + ln(e)', 0), 3), 'Парсер: функції exp, sin, ln та константи pi, e');
  ok(near(ev('y*ln(y)', 0, Math.E ** 2), 2 * Math.E ** 2), 'Парсер: y*ln(y)');
  ok(ev('1/0') === Infinity, 'Парсер: ділення на 0 дає Infinity без винятку');
  for (const bad of ['2x', 'foo(1)', '(1+2', 'x +', '1 $ 2', 'z+1']) { let e = false; try { ODE.compileExpr(bad); } catch (err) { e = true; } ok(e, `Парсер: помилка для «${bad}»`); } }

// --- Аналітична перевірка точного розв'язку варіанта 10: y' = x² − y ---
{ const dex = x => 2 * x - 2 + 2 * Math.exp(-x); let m = 0;
  for (let i = 0; i <= 100; i++) { const x = 2 * i / 100; m = Math.max(m, Math.abs(dex(x) - V.f(x, V.exact(x)))); }
  ok(m < 1e-14, `Підстановка: max |y'(x) − f(x, y(x))| = ${m.toExponential(1)}`);
  ok(Math.abs(V.exact(0)) < 1e-15, 'Початкова умова: y(0) = 0');
  let c = 0; for (let i = 1; i < 20; i++) { const x = 2 * i / 20, h = 1e-5; c = Math.max(c, Math.abs((V.exact(x + h) - V.exact(x - h)) / (2 * h) - V.f(x, V.exact(x)))); }
  ok(c < 1e-8, `Підстановка (чисельна похідна): max = ${c.toExponential(1)}`); }

// --- Strategy: реєстр та інтерфейс ---
ok(R.list().map(s => s.id).join() === 'euler,heun,rk4', 'Strategy: у реєстрі euler, heun, rk4');
ok(R.list().map(s => s.order).join() === '1,2,4', 'Strategy: порядки 1, 2, 4');

// --- Одиничні кроки (точність на поліномах) ---
{ const P = f => ODE.makeProblem({ f, x0: 0, y0: 0, xEnd: 1 });
  ok(near(ODE.solve(S('euler'), P('1'), 4).y[4], 1), 'Ейлер точний для y\'=1');
  ok(near(ODE.solve(S('heun'), P('2*x'), 4).y[4], 1), 'Хойн точний для y\'=2x (y = x²)');
  ok(near(ODE.solve(S('rk4'), P('4*x^3'), 2).y[2], 1), 'РК4 точний для y\'=4x³ (y = x⁴)');
  const e = ODE.solve(S('euler'), V, 5);
  ok(near(e.y[1], 0) && near(e.y[2], 0.064), `Ейлер, варіант 10, h = 0,4: y₁ = 0, y₂ = 0,064 (отримано ${e.y[2]})`);
  const s = ODE.solve(S('rk4'), V, 20); ok(s.xs.length === 21 && s.xs[20] === 2 && s.xs[0] === 0, 'solve: n+1 вузлів, x₀ = 0, xₙ = 2 точно'); }

// --- Ефективність: кількість обчислень f на крок (Ейлер 1, Хойн 2, РК4 4) ---
{ const cnt = id => { let c = 0; const P = ODE.makeProblem({ f: 'x - y', x0: 0, y0: 1, xEnd: 1 }), F = P.F; ODE.integrate(S(id), (x, y) => { c++; return F(x, y); }, 0, [1], 1, 10); return c / 10; };
  ok(cnt('euler') === 1 && cnt('heun') === 2 && cnt('rk4') === 4, `Обчислень f на крок: Ейлер ${cnt('euler')}, Хойн ${cnt('heun')}, РК4 ${cnt('rk4')} (очікується 1; 2; 4)`); }

// --- Порядок точності: e(h)/e(h/2) ---
const study = ODE.orderStudy(V, ['euler', 'heun', 'rk4'], [5, 10, 20, 40, 80, 160, 320]);
{ const last = id => study[id].ratioMax[study[id].ratioMax.length - 1];
  ok(last('euler') > 1.95 && last('euler') < 2.05, `Ейлер: асимптотичне відношення ≈ 2 (n=160→320: ${last('euler').toFixed(3)})`);
  ok(last('heun') > 3.9 && last('heun') < 4.1, `Хойн: асимптотичне відношення ≈ 4 (${last('heun').toFixed(3)})`);
  ok(last('rk4') > 15.5 && last('rk4') < 16.5, `РК4: асимптотичне відношення ≈ 16 (${last('rk4').toFixed(3)})`);
  const r = id => study[id].ratioMax.slice(0, 2);   // 5→10 та 10→20 (завдання)
  ok(r('euler').every(v => v > 1.5 && v < 2.5), `Ейлер, 5→10→20: ${r('euler').map(v => v.toFixed(2))}`);
  ok(r('heun').every(v => v > 3 && v < 5), `Хойн, 5→10→20: ${r('heun').map(v => v.toFixed(2))}`);
  ok(r('rk4').every(v => v > 12 && v < 20), `РК4 (обов'язковий тест), 5→10→20: ${r('rk4').map(v => v.toFixed(2))}`);
  ok(study.rk4.endErr[2] < study.heun.endErr[2] && study.heun.endErr[2] < study.euler.endErr[2], 'Похибка в кінці: РК4 < Хойн < Ейлер (n=20)'); }

// --- Мутаційний тест: РК4 з хибним кроком h (замість h/2) у k₂, k₃ має бути виявлений тестом порядку ---
{ class BuggyRK4 extends ODE.Strategy { constructor() { super('buggy', 'РК4 з помилкою', 4); }
    step(f, x, y, h) { const ad = (a, b, c) => a.map((v, i) => v + c * b[i]);
      const k1 = f(x, y), k2 = f(x + h / 2, ad(y, k1, h)), k3 = f(x + h / 2, ad(y, k2, h)), k4 = f(x + h, ad(y, k3, h));
      return { y: y.map((v, i) => v + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])), stages: [] }; } }
  R.register(new BuggyRK4()); const st = ODE.orderStudy(V, ['buggy'], [40, 80, 160]); R.unregister('buggy');
  const q = st.buggy.ratioMax[1]; ok(Math.abs(q - 16) > 5, `Мутація РК4 (h замість h/2): відношення ${q.toFixed(2)} ≠ 16 → помилку виявлено`); }

// --- Стійкість: y' = −20y, y(0) = 1, [0; 1] ---
{ const Pst = ODE.STABILITY, E = S('euler'), lam = -20;
  const a = ODE.solve(E, Pst, 5).y, b = ODE.solve(E, Pst, 10).y, c = ODE.solve(E, Pst, 20).y;
  ok(near(Math.abs(a[5]), 243, 1e-9) && a.every((v, i) => i === 0 || Math.sign(v) !== Math.sign(a[i - 1])), `Ейлер n=5 (h=0,2): |1−20h| = 3 → |y₅| = ${Math.abs(a[5])}, знак чергується, зростає`);
  ok(b.every((v, i) => near(Math.abs(v), 1, 1e-9)) && near(b[9], -1, 1e-9), 'Ейлер n=10 (h=0,1): |1−20h| = 1 → yᵢ = (−1)ⁱ — незгасаючі осциляції');
  ok(c.slice(1).every(v => Math.abs(v) < 1e-12), 'Ейлер n=20 (h=0,05): 1−20h = 0 → стійко, без осциляцій');
  const h = z => ['euler', 'heun', 'rk4'].map(id => S(id).amplification(z));
  ok(near(h(-4)[0], -3) && near(h(-4)[1], 5) && near(h(-4)[2], 5), 'R(z) при z = −4 (n=5): −3; 5; 5');
  ok(near(h(-2)[0], -1) && near(h(-2)[1], 1) && near(h(-2)[2], 1 / 3), 'R(z) при z = −2 (n=10): −1; 1; 1/3');
  ok(near(h(-1)[0], 0) && near(h(-1)[1], 0.5) && near(h(-1)[2], 0.375), 'R(z) при z = −1 (n=20): 0; 0,5; 0,375'); }

// --- Розширюваність Strategy: новий метод без зміни інтерфейсу ---
{ class Midpoint extends ODE.Strategy { constructor() { super('midpoint', 'Середньої точки', 2); }
    amplification(z) { return 1 + z + z * z / 2; }
    step(f, x, y, h) { const k1 = f(x, y), k2 = f(x + h / 2, y.map((v, i) => v + h / 2 * k1[i])); return { y: y.map((v, i) => v + h * k2[i]), stages: [] }; } }
  R.register(new Midpoint()); const st = ODE.orderStudy(V, ['midpoint'], [40, 80, 160]);
  ok(R.list().length === 4 && R.get('midpoint').order === 2, 'Strategy: додано метод середньої точки без змін Solver/UI');
  ok(st.midpoint.ratioMax[1] > 3.8 && st.midpoint.ratioMax[1] < 4.2, `Новий метод працює: відношення ≈ 4 (${st.midpoint.ratioMax[1].toFixed(2)})`); R.unregister('midpoint'); }

// --- Задача без точного розв'язку: еталон РК4 з дрібним кроком ---
{ const P = ODE.makeProblem({ f: 'x^2 - y', x0: 0, y0: 0, xEnd: 2 }), e = ODE.errors(P, ODE.solve(S('rk4'), P, 20));
  ok(!P.exact && e.max < 1e-5, `Еталон (без точного розв'язку): max похибка РК4 n=20 = ${e.max.toExponential(1)}`); }

// --- Бонус: система Лотки–Вольтерри (РК4) ---
{ const lv = ODE.lotkaVolterra({ alpha: 1, beta: 0.1, gamma: 1.5, delta: 0.075 }), eq = lv.equilibrium;
  ok(near(eq[0], 20) && near(eq[1], 10), `ЛВ: точка рівноваги (γ/δ; α/β) = (${eq[0]}; ${eq[1]})`);
  const run = (id, n) => ODE.integrate(S(id), lv.F, 0, [10, 5], 30, n), drift = r => Math.max(...r.Y.map(p => Math.abs(lv.H(p) / lv.H([10, 5]) - 1)));
  const rk = drift(run('rk4', 3000)), eu = drift(run('euler', 3000));
  ok(rk < 1e-6 && eu > 100 * rk, `ЛВ: дрейф інваріанта H: РК4 ${rk.toExponential(1)} ≪ Ейлер ${eu.toExponential(1)}`);
  const st = ODE.integrate(S('rk4'), lv.F, 0, eq, 30, 600); ok(st.Y.every(p => near(p[0], 20, 1e-9) && near(p[1], 10, 1e-9)), 'ЛВ: точка рівноваги залишається нерухомою'); }

// --- Експорт CSV ---
{ const csv = ODE.toCSV(V, 5, ['euler', 'heun', 'rk4']).split('\n');
  ok(csv[0] === 'x;y_exact;y_euler;y_heun;y_rk4;err_euler;err_heun;err_rk4' && csv.length === 7, 'CSV: заголовок і n+1 = 6 рядків');
  const row = csv[6].split(';').map(Number); ok(row.length === 8 && near(row[0], 2) && near(row[1], V.exact(2)), 'CSV: останній рядок x = 2, y_exact = y(2)'); }

console.log(fail ? `\n${fail} з ${total} FAILED` : `\nУСІ ${total} ТЕСТІВ ПРОЙДЕНО`); process.exit(fail ? 1 : 0);
