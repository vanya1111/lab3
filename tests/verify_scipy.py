# Перевірка scipy (дозволено лише для перевірки): python3 tests/verify_scipy.py
import json, numpy as np
from scipy.integrate import solve_ivp
for c in json.load(open('tests/export_for_scipy.json')):
    xs = np.array(c['xs']); s = solve_ivp(lambda x, y: x**2 - y, (0, 2), [0.0], method='DOP853', t_eval=xs, rtol=1e-13, atol=1e-14).y[0]
    ex = np.array(c['exact']); line = f"n={len(xs)-1:>2}  ‖scipy−точний‖∞={np.abs(s-ex).max():.1e}"
    for m in ('euler', 'heun', 'rk4'):
        y = np.array(c[m]); line += f"  | {m}: max|y−scipy|={np.abs(y-s).max():.3e} (власна похибка {np.abs(y-ex).max():.3e})"
    print(line)
