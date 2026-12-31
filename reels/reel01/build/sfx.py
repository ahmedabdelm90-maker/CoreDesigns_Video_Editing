# Synthesises light UI sound effects (no music) and writes sfx.wav aligned to the reel timeline.
import numpy as np, wave, os
SR = 48000; DUR = 59.5
out = np.zeros(int(SR * DUR))
rng = np.random.default_rng(3)
def env(n, a=0.005, r=0.1):
    t = np.arange(n) / SR; e = np.minimum(1, t / a) * np.exp(-t / r); return e
def add(sig, at, g):
    i = int(at * SR); j = min(len(out), i + len(sig)); out[i:j] += sig[:j - i] * g
def lp(x, k):  # simple one-pole lowpass
    y = np.zeros_like(x); a = k
    for i in range(1, len(x)): y[i] = y[i-1] + a * (x[i] - y[i-1])
    return y
def whoosh(d=0.38):
    n = int(SR * d); t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    # sweep: bandpass by difference of lowpasses with moving cutoff approximated by two fixed filters + amplitude shape
    x = lp(noise, 0.18) - lp(noise, 0.02)
    shape = np.sin(np.pi * t / d) ** 2
    return x * shape / (np.abs(x).max() + 1e-9)
def tick(f=2200, d=0.05):
    n = int(SR * d); t = np.arange(n) / SR
    return np.sin(2 * np.pi * f * t) * env(n, .001, .012)
def pop(f=420, d=0.16):
    n = int(SR * d); t = np.arange(n) / SR
    fr = f * (1 + 0.6 * np.exp(-t / 0.02))
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * env(n, .002, .05)
def thud(d=0.2):
    n = int(SR * d); t = np.arange(n) / SR
    return np.sin(2 * np.pi * 110 * t) * env(n, .003, .06) + 0.3 * lp(rng.standard_normal(n), .05) * env(n, .001, .03)
def sparkle(d=0.5):
    s = np.zeros(int(SR * d))
    for k in range(8):
        tk = tick(2600 + 300 * k, .04); i = int(k * d / 9 * SR); s[i:i + len(tk)] += tk * (1 - k / 10)
    return s
def low(d=0.35):
    n = int(SR * d); t = np.arange(n) / SR
    return np.sin(2 * np.pi * 150 * t * (1 - .25 * t / d)) * env(n, .005, .12)
def rise(d=1.2):
    n = int(SR * d); t = np.arange(n) / SR
    x = lp(rng.standard_normal(n), 0.08)
    return x / np.abs(x).max() * (t / d) ** 1.5 * np.exp(-np.maximum(0, t - d * .9) / .05)

for at in [3.62, 6.45, 9.5, 12.68, 20.5, 23.15, 32.95, 35.65, 37.9, 41.55, 44.95, 49.8, 55.25]:
    add(whoosh(), at - 0.1, 0.10)
# counter tick-run 1.36 -> 2.58 (accelerating)
ts = 1.36 + 1.22 * (np.linspace(0, 1, 16) ** 0.7)
for i, t in enumerate(ts): add(tick(1800 + i * 40), t, 0.05)
for at, f in [(2.58, 380), (4.14, 460), (11.62, 340), (22.3, 520), (22.45, 560), (22.6, 600), (44.3, 420), (50.86, 380), (54.16, 440), (58.4, 400)]:
    add(pop(f), at, 0.22)
for at in [12.85, 15.45, 17.5, 40.0, 41.2]: add(thud(), at, 0.20)
for at in [12.92, 15.86, 18.22]: add(sparkle(), at, 0.05)
add(rise(1.1), 10.16, 0.05)  # dots migrate
add(low(), 19.88, 0.20)       # failed delivery
for i, at in enumerate([26.52, 27.64, 28.70, 29.70, 30.82, 31.74, 32.26]): add(tick(1500 + i * 120, .06), at, 0.08)
add(rise(1.5), 34.0, 0.04)
for i in range(6): add(tick(2400, .04), 36.5 + i * .15, 0.04)
add(whoosh(.18), 43.95, 0.08)  # strike
add(tick(1700, .06), 47.42, 0.06)
out = np.clip(out, -1, 1)
with wave.open(os.path.join(os.path.dirname(__file__), '..', 'work', 'sfx.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
print('ok', np.abs(out).max())
