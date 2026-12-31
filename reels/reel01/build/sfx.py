# Synthesises light UI sound effects (no music) and writes sfx.wav aligned to the reel timeline.
import numpy as np, wave, os
SR = 48000; DUR = 55.5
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

for at in [3.88, 7.0, 10.18, 13.38, 22.1, 24.8, 35.4, 38.0, 40.25, 45.65, 52.6]:
    add(whoosh(), at - 0.1, 0.10)
ts = 1.36 + 1.22 * (np.linspace(0, 1, 16) ** 0.7)
for i, t in enumerate(ts): add(tick(1800 + i * 40), t, 0.05)
for at, f in [(2.58, 380), (4.26, 460), (12.3, 340), (24.1, 520), (24.25, 560), (24.4, 600), (50.46, 360), (52.96, 420)]:
    add(pop(f), at, 0.22)
for at in [13.5, 16.4, 18.9]: add(thud(), at, 0.20)
for at in [14.40, 17.22, 19.84]: add(sparkle(), at, 0.05)
add(rise(1.1), 10.82, 0.05)
add(low(), 21.54, 0.20)
for i, at in enumerate([28.78, 29.60, 30.48, 31.64, 33.00, 33.88, 34.50]): add(tick(1500 + i * 120, .06), at, 0.08)
add(rise(1.5), 36.4, 0.04)
for i in range(6): add(tick(2400, .04), 38.9 + i * .15, 0.04)
add(tick(1700, .06), 43.06, 0.06)
for i, at in enumerate([48.66, 49.0, 49.5, 50.02, 50.46, 50.92]): add(tick(1300 + i * 90, .07), at, 0.08)
for i in range(7): add(tick(1600 + i * 110, .05), 52.9 + i * .12, 0.05)
out = np.clip(out, -1, 1)
with wave.open(os.path.join(os.path.dirname(__file__), '..', 'work', 'sfx.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
print('ok', np.abs(out).max())
