// Етап 4. Застосунок ЛР №3: стан, задача, анімація побудови розв'язку, k₁…k₄, автомасштаб, 6 графіків, бонус ЛВ
const $ = id => document.getElementById(id);
const PAL = ['#d62728', '#2ca02c', '#1f77b4', '#9467bd', '#8c564b', '#e377c2'], MK = ['circle', 'square', 'diamond', 'tri', 'circle', 'square'], KCOL = ['#e67e22', '#8e44ad', '#16a085', '#c0392b'];
const idx = id => ODE.registry.list().findIndex(s => s.id === id), col = id => PAL[idx(id) % PAL.length], mk = id => MK[idx(id) % MK.length];
const S = { preset: 'v10', P: ODE.VARIANT10, n: 5, show: {}, view: 'sol', logErr: true, stages: true, prog: null, playing: false, speed: 1, mouse: null, pv: null, ev: null, snap: true, curveCache: null,
  lv: { alpha: 1, beta: 0.1, gamma: 1.5, delta: 0.075, x0: 10, y0: 5, T: 30, n: 3000 }, lvAnim: null };
let cvP, cvE, raf = 0, last = 0, cache = new Map(), grid = [], timeTimer = 0;
const ex = v => (v == null || !isFinite(v)) ? '—' : v.toExponential(2), fin = v => Number.isFinite(v);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const shown = () => ODE.registry.list().filter(s => S.show[s.id]);
const sig = (P, n) => [P.fSrc, P.x0, P.y0, P.xEnd, P.exactSrc, n].join('|');

function compute(n = S.n, P = S.P) {
  const key = sig(P, n); if (cache.has(key)) return cache.get(key);
  const m = {}; ODE.registry.list().forEach(s => { const sol = ODE.solve(s, P, n, true), e = ODE.errors(P, sol), ymax = Math.max(...sol.y.map(Math.abs)), exmax = Math.max(...e.ex.map(Math.abs));
    m[s.id] = { sol, e, bad: !sol.y.every(fin) || ymax > 1e12, grows: ymax > 3 * exmax + 1e-9 }; });
  const C = { n, P, m, ex: m.euler ? m.euler.e.ex : Object.values(m)[0].e.ex }; if (cache.size > 60) cache.clear(); cache.set(key, C); return C;
}
function curveOf(P) { const k = sig(P, 0); if (!S.curveCache || S.curveCache.k !== k) S.curveCache = { k, pts: ODE.curve(P, 300) }; return S.curveCache.pts; }

// ---------- специфікації графіків ----------
function solSpec(C, prog, compact) {
  const n = C.n, P = C.P, series = [{ pts: curveOf(P), color: '#111', width: 1.4 }], legend = [{ text: P.exact ? 'Точний розв’язок' : 'Еталон (РК4, дрібний крок)', color: '#111' }], labels = [];
  const upto = prog == null ? n : Math.min(n, Math.floor(prog)), frac = prog == null || prog >= n ? 0 : prog - upto;
  shown().forEach(s => { const sol = C.m[s.id].sol, pts = []; for (let i = 0; i <= upto; i++) pts.push([sol.xs[i], sol.y[i]]);
    const nodes = pts.slice(); if (frac > 0 && upto < n) pts.push([sol.xs[upto] + (sol.xs[upto + 1] - sol.xs[upto]) * frac, sol.y[upto] + (sol.y[upto + 1] - sol.y[upto]) * frac]);
    series.push({ pts, color: col(s.id), width: compact ? 1.4 : 2 }); series.push({ pts: nodes, color: col(s.id), line: false, marker: mk(s.id), size: 4.5 });
    legend.push({ text: `${s.name} (p=${s.order})${C.m[s.id].bad ? ' — розбіжність' : C.m[s.id].grows ? ' — зростає' : ''}`, color: col(s.id), marker: mk(s.id) }); });
  if (!compact && prog != null && S.stages && S.show.rk4 && upto < n && C.m.rk4) {      // проміжні точки k₁…k₄ поточного кроку РК4
    const h = C.m.rk4.sol.h, st = C.m.rk4.sol.steps[upto];
    st.forEach((q, j) => { const d = h * 0.22, k = q.k[0]; series.push({ pts: [[q.x - d, q.y[0] - k * d], [q.x + d, q.y[0] + k * d]], color: KCOL[j], width: 2.2, dash: [4, 3] });
      series.push({ pts: [[q.x, q.y[0]]], color: KCOL[j], line: false, marker: 'circle', size: 5 }); labels.push({ x: q.x, y: q.y[0], text: q.name + ` = ${(+k.toPrecision(4))}`, color: KCOL[j], dy: j * 15 }); });
    legend.push({ text: 'k₁…k₄ (поточний крок РК4)', color: KCOL[0], dash: true });
  }
  return { kind: 'sol', series, labels, legend: compact ? null : legend, title: compact ? `n=${n}, h=${(+C.m.euler.sol.h.toPrecision(4))}` : `${P.name}, n = ${n}, h = ${(+C.m.euler.sol.h.toPrecision(4))}`, xlabel: 'x', ylabel: 'y', guideX: compact ? null : guide() };
}
function errSpec(C, prog, compact) {
  const n = C.n, series = [], legend = [], upto = prog == null ? n : Math.min(n, Math.floor(prog));
  shown().forEach(s => { const e = C.m[s.id].e.err, pts = []; for (let i = 0; i <= upto; i++) { if (!fin(e[i])) continue; if (S.logErr && e[i] <= 0) continue; pts.push([C.m[s.id].sol.xs[i], e[i]]); }
    series.push({ pts, color: col(s.id), marker: mk(s.id), size: 3.5 }); legend.push({ text: s.name, color: col(s.id), marker: mk(s.id) }); });
  return { kind: 'err', series, legend: compact ? null : legend, logY: S.logErr, title: compact ? `похибка, n=${n}` : 'Похибка |y(xᵢ) − yᵢ|' + (C.P.exact ? '' : ' (відносно еталона)'), xlabel: 'x', ylabel: '|похибка|', guideX: compact ? null : guide() };
}
const guide = () => (S.mouse && cvP.px) ? cvP.inv(S.mouse.mx) : null;

// ---------- Лотка–Вольтерра (бонус) ----------
function lvCompute() {
  const L = S.lv, lv = ODE.lotkaVolterra(L), res = {}, H0 = lv.H([L.x0, L.y0]);
  shown().forEach(s => { const r = ODE.integrate(s, lv.F, 0, [L.x0, L.y0], L.T, L.n); res[s.id] = { r, drift: Math.max(...r.Y.map(p => Math.abs(lv.H(p) / H0 - 1))) }; });
  return { lv, res };
}
function lvSpecs(Cv, prog) {
  const L = S.lv, n = L.n, upto = prog == null ? n : Math.floor(clamp(prog, 0, n)), ph = [], ts = [], leg = [];
  const sub = (r, f) => { const st = Math.max(1, Math.ceil(upto / 1500)), a = []; for (let i = 0; i <= upto; i += st) a.push(f(i)); if (upto % st) a.push(f(upto)); return a; };
  Object.entries(Cv.res).forEach(([id, o]) => { ph.push({ pts: sub(o.r, i => [o.r.Y[i][0], o.r.Y[i][1]]), color: col(id), width: 1.6 }); leg.push({ text: ODE.registry.get(id).name, color: col(id) }); });
  ph.push({ pts: [[Cv.lv.equilibrium[0], Cv.lv.equilibrium[1]]], color: '#111', line: false, marker: 'diamond', size: 6 }); ph.push({ pts: [[L.x0, L.y0]], color: '#111', line: false, marker: 'circle', size: 5, hollow: true });
  leg.push({ text: 'точка рівноваги', color: '#111', marker: 'diamond', line: false }, { text: 'старт', color: '#111', marker: 'circle', hollow: true, line: false });
  const ref = Cv.res.rk4 || Object.values(Cv.res)[0]; if (ref) { ts.push({ pts: sub(ref.r, i => [ref.r.xs[i], ref.r.Y[i][0]]), color: '#1f77b4' }); ts.push({ pts: sub(ref.r, i => [ref.r.xs[i], ref.r.Y[i][1]]), color: '#d62728' }); }
  return { ph: { series: ph, legend: leg, title: 'Фазовий портрет: жертви x(t) — хижаки y(t)', xlabel: 'жертви x', ylabel: 'хижаки y', guideX: null },
    ts: { series: ts, legend: [{ text: 'жертви x(t)', color: '#1f77b4' }, { text: 'хижаки y(t)', color: '#d62728' }], title: 'Динаміка популяцій (метод ' + (ref ? 'РК4' : '') + ')', xlabel: 't', ylabel: 'чисельність', guideX: null } };
}

// ---------- цикл кадрів ----------
function lerp(cur, tgt, a) { if (!cur || S.snap) return { ...tgt }; for (const k in tgt) cur[k] += (tgt[k] - cur[k]) * a; return cur; }
const settled = (a, b) => Object.keys(b).every(k => Math.abs(a[k] - b[k]) < 1e-3 * (Math.abs(b.ymax - b.ymin) || 1));
function render(now, dt) {
  if (S.view === 'grid' || S.view === 'order') return false;
  const a = 1 - Math.exp(-dt / 110); let sp, es, more = false;
  if (S.view === 'lv') {
    const Cv = S.lvC || (S.lvC = lvCompute()), n = S.lv.n;
    if (S.playing) { S.prog = (S.prog || 0) + dt * S.speed * n / 8000; if (S.prog >= n) { S.prog = n; S.playing = false; } more = S.playing; }
    const o = lvSpecs(Cv, S.prog); sp = o.ph; es = o.ts; $('status').textContent = S.prog != null ? `крок ${Math.floor(S.prog)} з ${n}` : '';
  } else {
    const C = compute(), n = C.n, per = n <= 10 ? 1000 : n <= 20 ? 650 : 4000 / n;
    if (S.playing) { S.prog = (S.prog || 0) + dt * S.speed / per; if (S.prog >= n) { S.prog = n; S.playing = false; } more = S.playing; }
    sp = solSpec(C, S.prog); es = errSpec(C, S.prog); $('status').textContent = S.prog != null && S.prog < n ? `Крок ${Math.floor(S.prog) + 1} з ${n}: x = ${(+C.m.euler.sol.xs[Math.floor(S.prog)].toPrecision(4))}` : '';
    S.lastC = C; S.lastSp = sp;
  }
  const tv = autoView(sp), te = autoView(es); S.pv = lerp(S.pv, tv, a); S.ev = lerp(S.ev, te, a); S.snap = false;
  cvP.draw(sp, S.pv); cvE.draw(es, S.ev); if (S.view === 'sol') updateTip();
  return more || !settled(S.pv, tv) || !settled(S.ev, te);
}
function frame(now) { raf = 0; const dt = Math.min(100, last ? now - last : 16); last = now; if (render(now, dt)) kick(); else last = 0; }
function kick() { if (!raf) raf = requestAnimationFrame(frame); }

function updateTip() {
  const tip = $('tip'), C = S.lastC; if (!S.mouse || !cvP.px || !C) { tip.style.display = 'none'; return; }
  const m0 = C.m.euler.sol, i = Math.round((cvP.inv(S.mouse.mx) - m0.xs[0]) / m0.h); if (i < 0 || i > C.n) { tip.style.display = 'none'; return; }
  let h = `<b>i = ${i}, x = ${(+m0.xs[i].toPrecision(6))}</b><br>y<sub>точн.</sub> = ${(+C.ex[i].toPrecision(8))}`;
  shown().forEach(s => { h += `<br><span style="color:${col(s.id)}">${s.name}:</span> ${(+C.m[s.id].sol.y[i].toPrecision(8))}  (Δ = ${ex(C.m[s.id].e.err[i])})`; });
  tip.innerHTML = h; tip.style.display = 'block'; const r = cvP.cv.getBoundingClientRect(); tip.style.left = Math.min(r.left + scrollX + S.mouse.mx + 14, scrollX + innerWidth - 320) + 'px'; tip.style.top = (r.top + scrollY + S.mouse.my + 14) + 'px';
}

// ---------- таблиці ----------
function flag(m) { return m.bad ? 'розбіжність' : m.grows ? 'зростає (нестійко)' : 'OK'; }
function updateInfo() {
  let C; try { C = compute(); } catch (e) { $('status').textContent = 'Помилка: ' + e.message; return; }
  const ids = ODE.registry.list();
  $('info').innerHTML = `<table><tr><th>Метод</th><th>Порядок p</th><th>max |похибка|</th><th>похибка в x = ${S.P.xEnd}</th><th>Час, мс</th><th>Стан</th></tr>` + ids.map(s => { const m = C.m[s.id];
    return `<tr><td style="color:${col(s.id)}"><b>${s.name}</b></td><td>${s.order}</td><td>${ex(m.e.max)}</td><td>${ex(m.e.end)}</td><td id="t_${s.id}">…</td><td>${flag(m)}</td></tr>`; }).join('') + '</table>';
  const rows = [5, 10, 20].map(n => { const c = compute(n); return ids.map((s, j) => `<tr>${j ? '' : `<td rowspan="${ids.length}"><b>${n}</b></td>`}<td style="color:${col(s.id)}">${s.name}</td><td>${ex(c.m[s.id].e.max)}</td><td>${ex(c.m[s.id].e.end)}</td></tr>`).join(''); }).join('');
  $('t3').innerHTML = `<table><tr><th>n</th><th>Метод</th><th>max |похибка|</th><th>в кінці інтервалу</th></tr>${rows}</table>`;
  const ns = [5, 10, 20, 40, 80, 160, 320], st = ODE.orderStudy(S.P, ids.map(s => s.id), ns);
  $('order').innerHTML = `<table><tr><th>Метод (p)</th>${ns.slice(1).map((n, i) => `<th>${ns[i]}→${n}</th>`).join('')}<th>теорія 2ᵖ</th></tr>` + ids.map(s => `<tr><td style="color:${col(s.id)}"><b>${s.name}</b> (${s.order})</td>${st[s.id].ratioMax.map(v => `<td>${v.toFixed(2)}</td>`).join('')}<td><b>${2 ** s.order}</b></td></tr>`).join('') + '</table>';
  stabTable(); $('mode').textContent = `${S.P.name} · x ∈ [${S.P.x0}; ${S.P.xEnd}], y(${S.P.x0}) = ${S.P.y0}` + (S.P.exact ? ` · точний: y = ${S.P.exactSrc}` : ' · точного розв’язку немає — еталон РК4');
  clearTimeout(timeTimer); timeTimer = setTimeout(measure, 300);
}
function measure() { try { const P = S.P, n = S.n; ODE.registry.list().forEach(s => { const t = ODE.timeIt(() => ODE.solve(s, P, n), 15), e = $('t_' + s.id); if (e) e.textContent = t.toFixed(4); }); } catch (e) {} }
function stabTable() {
  const ids = ODE.registry.list(), P = ODE.STABILITY;
  $('stab').innerHTML = `<table><tr><th>n</th><th>h</th><th>z = hλ</th>${ids.map(s => `<th style="color:${col(s.id)}">R(z) ${s.name}</th>`).join('')}<th>Ейлер: |yₙ| (точне ${(+Math.exp(-20).toPrecision(2)).toExponential(1)})</th><th>Поведінка Ейлера</th></tr>` +
    [5, 10, 20, 40].map(n => { const h = 1 / n, z = -20 * h, y = ODE.solve(ODE.registry.get('euler'), P, n).y, r = ids.map(s => s.amplification(z)), R = r[0];
      const beh = Math.abs(R) > 1 + 1e-9 ? 'нестійко: зростання зі зміною знаку' : Math.abs(Math.abs(R) - 1) < 1e-9 ? 'межа стійкості: незгасаючі осциляції' : R === 0 || Math.abs(R) < 1e-9 ? 'стійко, y₁ = 0 (нульовий множник)' : R < 0 ? 'стійко, згасаючі осциляції' : 'стійко, монотонно';
      return `<tr><td>${n}</td><td>${h}</td><td>${z}</td>${r.map(v => `<td>${(+v.toPrecision(4))}</td>`).join('')}<td>${ex(Math.abs(y[n]))}</td><td>${beh}</td></tr>`; }).join('') + '</table>';
}
function lvInfo() {
  const Cv = S.lvC || (S.lvC = lvCompute());
  $('lvinfo').innerHTML = `<table><tr><th>Метод</th><th>max |H(t)/H₀ − 1| (дрейф інваріанта)</th><th>y(T) жертви</th><th>y(T) хижаки</th></tr>` + Object.entries(Cv.res).map(([id, o]) => { const p = o.r.Y[o.r.Y.length - 1]; return `<tr><td style="color:${col(id)}"><b>${ODE.registry.get(id).name}</b></td><td>${ex(o.drift)}</td><td>${(+p[0].toPrecision(5))}</td><td>${(+p[1].toPrecision(5))}</td></tr>`; }).join('') +
    `</table><p>Точка рівноваги (γ/δ; α/β) = (${(+Cv.lv.equilibrium[0].toPrecision(5))}; ${(+Cv.lv.equilibrium[1].toPrecision(5))}). Точний розв’язок — замкнені орбіти (H = const); Ейлер «розкручує» спіраль назовні, РК4 зберігає орбіту.</p>`;
}

// ---------- 6 графіків ----------
function buildGrid() { const g = $('grid'); g.innerHTML = ''; grid = []; for (const t of ['sol', 'err']) for (const n of [5, 10, 20]) { const d = document.createElement('div'); d.className = 'cell'; const cv = document.createElement('canvas'); d.appendChild(cv); g.appendChild(d); grid.push({ cv, t, n }); } grid.forEach(o => o.p = new Plot(o.cv, true)); }
function drawGrid() { try { grid.forEach(o => { o.p.resize(); const C = compute(o.n), sp = o.t === 'sol' ? solSpec(C, null, true) : errSpec(C, null, true); sp.title = (o.t === 'sol' ? 'Розв’язок' : 'Похибка') + `, n=${o.n}`; o.p.draw(sp, autoView(sp)); }); } catch (e) { $('status').textContent = 'Помилка: ' + e.message; } }

// ---------- керування ----------
function setProblem(P, preset) { S.P = P; S.preset = preset; S.curveCache = null; S.prog = null; S.playing = false; S.snap = true; S.pv = S.ev = null;
  $('f').value = P.fSrc; $('x0').value = P.x0; $('y0').value = P.y0; $('xe').value = P.xEnd; $('exact').value = P.exactSrc; $('preset').value = preset; changed(); }
function changed() { S.prog = null; S.playing = false; S.snap = true; S.pv = S.ev = null; S.lvC = null; S.lvDone = false; try { if (S.view === 'lv') { lvInfo(); } else { updateInfo(); } } catch (e) { $('status').textContent = 'Помилка: ' + e.message; } if (S.view === 'grid') drawGrid(); kick(); }
function setView(v) { S.view = v; S.snap = true; S.pv = S.ev = null; S.prog = null; S.playing = false; document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  $('plots').hidden = !(v === 'sol' || v === 'lv'); $('grid').hidden = v !== 'grid'; $('tables').hidden = !(v === 'sol' || v === 'order' || v === 'grid'); $('lvbox').hidden = v !== 'lv'; $('probbox').hidden = v === 'lv';
  $('stabbox').hidden = v !== 'order'; $('t3box').hidden = v !== 'order' && v !== 'sol'; $('status').textContent = '';
  if (v === 'grid') { if (!grid.length) buildGrid(); drawGrid(); } else { cvP.resize(); cvE.resize(); } S.lvC = null; if (v === 'lv') lvInfo(); else updateInfo(); kick(); }
function buildMethodBoxes() { const box = $('methods'); box.innerHTML = '<b>Методи:</b>'; ODE.registry.list().forEach(s => { if (!(s.id in S.show)) S.show[s.id] = true;
  const l = document.createElement('label'), c = document.createElement('input'); c.type = 'checkbox'; c.checked = S.show[s.id]; c.onchange = () => { S.show[s.id] = c.checked; S.lvC = null; S.snap = true; if (S.view === 'lv') lvInfo(); if (S.view === 'grid') drawGrid(); kick(); };
  l.append(c, ' ', Object.assign(document.createElement('span'), { textContent: s.name, style: `color:${col(s.id)};font-weight:600` })); box.appendChild(l); }); }
function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' })); a.download = name; a.click(); }

window.addEventListener('DOMContentLoaded', () => {
  cvP = new Plot($('cv'), false); cvE = new Plot($('ecv'), false); buildMethodBoxes();
  document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { S.n = +b.dataset.n; $('nn').value = S.n; document.querySelectorAll('[data-n]').forEach(x => x.classList.toggle('on', x === b)); changed(); });
  $('nn').onchange = e => { const v = clamp(Math.floor(+e.target.value) || 5, 1, 5000); S.n = v; e.target.value = v; document.querySelectorAll('[data-n]').forEach(x => x.classList.toggle('on', +x.dataset.n === v)); changed(); };
  document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => setView(b.dataset.view));
  $('preset').onchange = e => { if (e.target.value === 'v10') setProblem(ODE.VARIANT10, 'v10'); else if (e.target.value === 'stab') setProblem(ODE.STABILITY, 'stab'); else { S.preset = 'custom'; } };
  $('applyP').onclick = () => { try { const P = ODE.makeProblem({ f: $('f').value, x0: +$('x0').value, y0: +$('y0').value, xEnd: +$('xe').value, exact: $('exact').value.trim() || null, name: 'Власна задача: y′ = ' + $('f').value });
      if (![P.x0, P.y0, P.xEnd].every(fin) || P.xEnd <= P.x0) throw new Error('Потрібно x₀ < xₖ, усі числа скінченні'); P.f(P.x0, P.y0); setProblem(P, 'custom'); $('status').textContent = 'Задачу застосовано.'; } catch (e) { $('status').textContent = 'Помилка: ' + e.message; } };
  $('logErr').onchange = e => { S.logErr = e.target.checked; S.snap = true; if (S.view === 'grid') drawGrid(); kick(); };
  $('stages').onchange = e => { S.stages = e.target.checked; kick(); };
  $('play').onclick = () => { if (S.view !== 'sol' && S.view !== 'lv') setView('sol'); S.prog = 0; S.playing = true; S.pv = S.ev = null; S.snap = true; kick(); };
  $('stepF').onclick = () => { if (S.view !== 'sol' && S.view !== 'lv') setView('sol'); S.playing = false; S.prog = Math.min(S.n, Math.floor(S.prog == null ? -1 : S.prog) + 1); kick(); };
  $('stepB').onclick = () => { if (S.view !== 'sol') setView('sol'); S.playing = false; S.prog = Math.max(0, Math.ceil(S.prog == null ? S.n : S.prog) - 1); kick(); };
  $('stop').onclick = () => { S.playing = false; S.prog = null; kick(); }; $('speed').oninput = e => { S.speed = +e.target.value; };
  $('csv').onclick = () => { try { download(`ode_${S.preset}_n${S.n}.csv`, ODE.toCSV(S.P, S.n, ODE.registry.list().map(s => s.id))); } catch (e) { $('status').textContent = 'Помилка: ' + e.message; } };
  $('applyLV').onclick = () => { ['alpha', 'beta', 'gamma', 'delta', 'x0', 'y0', 'T', 'n'].forEach(k => { const v = +$('lv_' + k).value; if (fin(v) && v > 0) S.lv[k] = k === 'n' ? Math.min(20000, Math.floor(v)) : v; }); S.lvC = null; S.prog = null; S.playing = false; S.snap = true; lvInfo(); kick(); };
  $('cv').onmousemove = e => { const r = $('cv').getBoundingClientRect(); S.mouse = { mx: e.clientX - r.left, my: e.clientY - r.top }; kick(); }; $('cv').onmouseleave = () => { S.mouse = null; kick(); };
  addEventListener('resize', () => { if (S.view === 'grid') drawGrid(); else { cvP.resize(); cvE.resize(); S.snap = true; kick(); } });
  setProblem(ODE.VARIANT10, 'v10'); setView('sol');
});
