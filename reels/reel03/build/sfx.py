# Synthesises light UI sound effects (no music) and writes sfx.wav aligned to the reel timeline.
import numpy as np, wave, os
SR = 48000; DUR = 130.3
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
for at in [7.8, 13.1, 16.3, 44.0, 80.6, 92.5, 108.4, 115.6, 126.8]:
    add(whoosh(), at - 0.1, 0.10)
for at, f in [(0.54, 380), (12.24, 340), (22.06, 420), (45.86, 460), (47.64, 480), (50.46, 500), (53.84, 460), (56.18, 480), (58.72, 500), (63.82, 420), (70.44, 380), (73.40, 440), (74.76, 520), (80.64, 360), (95.66, 420), (127.02, 420)]:
    add(pop(f), at, 0.2)
for at in [9.12, 10.56, 14.1, 19.58, 19.9, 86.70, 88.34, 89.88]: add(thud(), at, 0.16)
add(sparkle(), 25.78, 0.04); add(sparkle(), 34.92, 0.04)
for at in [98.10, 98.70, 99.84, 116.5, 118.5, 120.7, 122.76, 123.98, 125.44]: add(tick(1700, .06), at, 0.07)
add(low(), 119.9, 0.16)
add(whoosh(.18), 103.44, 0.08)
add(tick(1700, .06), 112.36, 0.06)
out = np.clip(out, -1, 1)
with wave.open(os.path.join(os.path.dirname(__file__), '..', 'work', 'sfx.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
print('ok', np.abs(out).max())
