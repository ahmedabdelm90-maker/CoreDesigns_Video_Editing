# Synthesises light UI sound effects (no music) and writes sfx.wav aligned to the reel timeline.
import numpy as np, wave, os
SR = 48000; DUR = 122.0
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
for at in [5.85, 12.85, 20.55, 41.05, 45.35, 63.15, 68.0, 73.15, 81.95, 94.15, 100.5, 109.8, 118.85]:
    add(whoosh(), at - 0.1, 0.10)
for at, f in [(0.82, 380), (11.8, 340), (19.78, 420), (28.14, 480), (31.22, 500), (34.86, 520), (41.88, 380), (63.46, 440), (66.5, 460), (89.74, 420), (95.28, 400), (119.42, 420)]:
    add(pop(f), at, 0.22)
for at in [14.2, 15.32, 16.18, 47.78, 54.5, 59.66, 112.14, 114.94]: add(thud(), at, 0.18)
for i in range(8): add(tick(1900 + i * 60), 8.7 + i * .09, 0.05)
for i, at in enumerate([21.44, 23.42, 24.80, 26.14]): add(tick(1500 + i * 150, .06), at, 0.08)
for at in [36.90, 38.56, 39.76]: add(low(.25), at, 0.12)
add(rise(1.0), 10.8, 0.05); add(rise(0.9), 77.2, 0.04); add(rise(1.0), 79.2, 0.05)
add(whoosh(.18), 71.2, 0.08); add(whoosh(.18), 99.96, 0.08)
add(sparkle(), 68.3, 0.04); add(sparkle(), 113.0, 0.04); add(sparkle(), 116.14, 0.04)
add(tick(1700, .06), 104.26, 0.06)

out = np.clip(out, -1, 1)
with wave.open(os.path.join(os.path.dirname(__file__), '..', 'work', 'sfx.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
print('ok', np.abs(out).max())
