"""Synthesises the soundtrack from cues.json. Everything here is generated: no samples.
usage: python audio.py cues.json out.wav"""
import json, sys, wave
import numpy as np

SR, DUR, BEAT = 48000, 26.0, 0.5
N = int(SR * DUR)
rng = np.random.default_rng(4)
music, fx, duck = np.zeros((N, 2)), np.zeros((N, 2)), np.ones(N)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
tt = lambda d: np.arange(int(SR * d)) / SR

def put(bus, t, x, g=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N: return
    if i < 0: x, i = x[-i:], 0
    x = x[: N - i]
    bus[i:i + len(x), 0] += x * g * np.cos((pan + 1) * np.pi / 4) * 1.414
    bus[i:i + len(x), 1] += x * g * np.sin((pan + 1) * np.pi / 4) * 1.414

def band(x, lo=0, hi=SR / 2):
    """FFT band filter with soft edges."""
    f = np.fft.rfftfreq(len(x), 1 / SR); X = np.fft.rfft(x)
    if lo: X *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 6)
    if hi < SR / 2: X *= 1 / np.sqrt(1 + (f / hi) ** 6)
    return np.fft.irfft(X, len(x))

def saw(f, d, cut, det=0.0):
    t = tt(d); x = np.zeros_like(t)
    for k in range(1, int(min(cut * 3, 14000) / f) + 1):
        x += np.sin(2 * np.pi * f * (1 + det) * k * t + k) / k / np.sqrt(1 + (k * f / cut) ** 4)
    return x * 0.6

def fade(x, a=0.002, r=0.01):
    x = x.copy(); na, nr = max(int(a * SR), 1), max(int(r * SR), 1)
    x[:na] *= np.linspace(0, 1, na); x[-nr:] *= np.linspace(1, 0, nr); return x

# --- drums
def kick(d=0.34):
    t = tt(d); return fade(np.tanh(2.2 * np.sin(2 * np.pi * (48 * t + 5.2 * (1 - np.exp(-t * 34)))) * np.exp(-t * 9)) + 0.25 * band(rng.standard_normal(len(t)), 2500) * np.exp(-t * 300))
def clap():
    t = tt(0.26); n = band(rng.standard_normal(len(t)), 900, 7500)
    e = np.exp(-t * 22) + sum(np.where(t >= o, np.exp(-(t - o) * 160), 0) for o in (0, .011, .022))
    return fade(n * e * 0.5)
def hat(d=0.05):
    t = tt(d + 0.03); return fade(band(rng.standard_normal(len(t)), 7500) * np.exp(-t / d * 4))
def boom(d=1.6, f=41):
    t = tt(d); return fade(np.tanh(1.8 * np.sin(2 * np.pi * (f * t + 7 * (1 - np.exp(-t * 18)))) * np.exp(-t * 2.8)) + band(rng.standard_normal(len(t)), 300, 5000) * np.exp(-t * 9) * 0.3, r=0.2)
def crash(d=1.8):
    t = tt(d); return fade(band(rng.standard_normal(len(t)), 4500) * np.exp(-t * 2.6), r=0.3)

def riser(d):
    t = tt(d); u = t / d; out = np.zeros_like(t); n = rng.standard_normal(len(t))
    for lo, hi, c in ((300, 900, .15), (900, 2500, .45), (2500, 6000, .75), (6000, 14000, 1.0)):
        out += band(n, lo, hi) * np.exp(-((u - c) / 0.33) ** 2)
    ph = 2 * np.pi * np.cumsum(180 * 2 ** (u * 2.3)) / SR
    return fade((out * 0.6 + 0.18 * np.sin(ph) * u) * u ** 1.6, r=0.02)
def whoosh(d=0.55):
    t = tt(d); u = t / d; n = rng.standard_normal(len(t))
    return fade(band(n, 250, 1300) * np.sin(np.pi * u) ** 2 + 0.6 * band(n, 1300, 6000) * np.exp(-((u - .62) / .2) ** 2), r=0.05)

# --- music: F minor, four chords of one bar each
ROOT = [29, 25, 32, 27]                       # F Db Ab Eb
CHORD = [[53, 60, 63, 68, 72], [53, 56, 60, 65, 72], [51, 56, 60, 63, 70], [51, 55, 58, 65, 70]]
def stab(ch, d=0.3, cut=2600):
    t = tt(d); x = sum(saw(hz(m), d, cut, dd) for m in ch for dd in (-.003, .003)); return fade(x * np.exp(-t * 9) * 0.16, 0.003, 0.03)
def bass(m, d):
    t = tt(d); return fade(np.tanh(1.5 * (np.sin(2 * np.pi * hz(m + 12) * t) + 0.5 * saw(hz(m + 12), d, 420))) * np.exp(-t * 2.2), 0.004, 0.02)
def pluck(m, d=0.28):
    t = tt(d); f = hz(m); return fade((np.sin(2 * np.pi * f * t + 1.6 * np.exp(-t * 20) * np.sin(4 * np.pi * f * t))) * np.exp(-t * 13))
def pad(ch, d, cut):
    t = tt(d); x = sum(saw(hz(m), d, cut, dd) for m in ch for dd in (-.004, 0, .005)); return fade(x * 0.05, 0.25, 0.25)

def hit_kick(t, g=1.0):
    put(music, t, kick(), 0.8 * g)
    i = int(t * SR); n = min(int(0.26 * SR), N - i)
    duck[i:i + n] = np.minimum(duck[i:i + n], 0.25 + 0.75 * np.linspace(0, 1, n) ** 1.4)

bed = np.zeros((N, 2)) # everything the kick pushes down
def groove(start, end, lead=False):
    for b in range(round((end - start) / BEAT)):
        t = start + b * BEAT; bar = int((t - 4) // 2) % 4; beat = b % 4; ch = CHORD[bar]
        last = t + BEAT * 2 > end + 1e-6
        if not (last and beat == 3): hit_kick(t)
        if beat % 2: put(music, t, clap(), 0.5, 0.05)
        put(music, t + BEAT / 2, hat(0.09), 0.2, -0.2)
        for k in range(4): put(music, t + k * BEAT / 4, hat(0.03), 0.07 + 0.03 * (k == 2), 0.3)
        for o, l, up in ((0.25, .2, 0), (0.375, .12, 12)): put(bed, t + o, bass(ROOT[bar] + up, l), 0.36)
        if beat in (0, 2): put(bed, t + (0 if beat == 0 else 0.25), stab(ch, 0.34), 0.55, -0.15)
        if beat == 1: put(bed, t + 0.375, stab(ch, 0.26, 3400), 0.45, 0.2)
        if lead:
            for k in range(4):
                put(bed, t + k * BEAT / 4, pluck(ch[(b * 4 + k) * 3 % 5] + 12), 0.13, 0.5 * (-1) ** k)
                put(bed, t + k * BEAT / 4 + 0.375, pluck(ch[(b * 4 + k) * 3 % 5] + 12), 0.045, -0.5 * (-1) ** k)

# 0-4 the five picks, then the question
for k in range(4): put(music, 2 + k * 0.5, kick(), 0.55)
for k in range(8): put(music, 2 + k * 0.25, hat(0.04), 0.14, 0.2)
for k in range(8): put(music, 3 + k * 0.125 * (1 if k < 4 else 1), clap(), 0.06 + 0.035 * k) if k < 7 else None
put(bed, 2, pad(CHORD[3], 1.9, 900), 1.0)
put(music, 2.0, riser(1.95), 0.5)
groove(4, 11)
# 11-14 the wave of dots
for i, (s, d) in enumerate(((11, 2), (13, 0.95))): put(bed, s, pad(CHORD[1 + 2 * i], d, 700 + 700 * i), 1.2)
for k in range(11): put(bed, 11.25 + k * 0.25, pluck(CHORD[1 if k < 7 else 3][k * 2 % 5] + (12 if k > 5 else 0)), 0.16, 0.6 * (-1) ** k)
put(music, 11.6, riser(2.3), 0.62)
for k in range(8): put(music, 13 + k * 0.125 if k < 7 else 13.875, clap(), 0.05 + 0.03 * k)
groove(14, 22, lead=True)
put(music, 21.1, riser(0.88), 0.4)
# 22-26 the end card rings out
end = [53, 60, 63, 67, 68, 72]
x = tt(4.0); ring = sum(saw(hz(m), 4.0, 1500, dd) for m in end for dd in (-.004, .004)) * np.exp(-x * 0.9) * 0.05
put(bed, 22, fade(ring, 0.004, 1.2), 1.5); put(bed, 22, fade(np.sin(2 * np.pi * hz(29) * x) * np.exp(-x * 1.1), 0.01, 1), 0.5)
for k in range(12): put(bed, 22.5 + k * 0.25, pluck(end[k * 5 % 6] + 12, 0.5), 0.13 * 0.86 ** k, 0.6 * (-1) ** k)
music += bed * duck[:, None]

# --- sound effects, on the picture's own cues
def key():
    t = tt(0.05); return fade(band(rng.standard_normal(len(t)), 1500, 6500) * np.exp(-t * 170) + 0.4 * np.sin(2 * np.pi * rng.uniform(210, 270) * t) * np.exp(-t * 110))
def pop(m):
    t = tt(0.13); return fade(np.sin(2 * np.pi * np.cumsum(hz(m) * (1 + 0.7 * np.exp(-t * 60))) / SR) * np.exp(-t * 34))
def thud():
    t = tt(0.3); return fade(np.tanh(2 * np.sin(2 * np.pi * (62 * t + 2.4 * (1 - np.exp(-t * 30)))) * np.exp(-t * 15)) + band(rng.standard_normal(len(t)), 200, 1800) * np.exp(-t * 45) * 0.5)
for c in json.load(open(sys.argv[1])):
    t, name, v = c['t'], c['name'], c['v']
    if name == 'slam':
        put(fx, t, boom(0.5, 46), 0.75); put(fx, t, stab([41 + [0, 3, 7, 8, 10][v] + o for o in (0, 12, 19)], 0.4, 3800), 0.95); put(fx, t, crash(0.35), 0.14)
    elif name == 'line': put(fx, t, boom(1.2), 0.75); put(fx, t, crash(1.2), 0.2)
    elif name in ('drop', 'reveal', 'end'): put(fx, t, boom(2.0), 0.8); put(fx, t, crash(2.2), 0.32)
    elif name == 'whoosh': put(fx, t, whoosh(), 0.5)
    elif name == 'key': put(fx, t, key(), 0.5, rng.uniform(-.25, .25))
    elif name == 'enter': put(fx, t, key(), 0.8); put(fx, t, pop(77), 0.3)
    elif name == 'thud': put(fx, t, thud(), 0.5, (v - 2) * 0.25)
    elif name == 'click': put(fx, t, key(), 0.9); put(fx, t + 0.01, pop(84), 0.35)
    elif name == 'hover': put(fx, t, pop(72), 0.24)
    elif name == 'pop': put(fx, t, pop([65, 68, 72, 75, 80][v]), 0.4, (v - 2) * 0.2)
    elif name == 'count':
        for k in range(22): put(fx, t + 0.95 * (1 - (1 - k / 22) ** 0.5), key(), 0.22, 0.3 * (-1) ** k)

mix = music * 0.8 + fx * 0.8
# a little shared room
ir = rng.standard_normal((int(SR * 0.9), 2)) * np.exp(-np.arange(int(SR * 0.9)) / SR * 7)[:, None]
n = 1 << int(np.ceil(np.log2(N + len(ir))))
for ch in (0, 1):
    wet = np.fft.irfft(np.fft.rfft(band(bed[:, ch] * 0.6 + fx[:, ch] * 0.5, 350), n) * np.fft.rfft(ir[:, ch], n), n)[:N]
    mix[:, ch] += wet * 0.012
mix = np.tanh(mix * 1.15)
mix[-int(0.6 * SR):] *= np.linspace(1, 0, int(0.6 * SR))[:, None] ** 1.5
mix *= 0.89 / np.abs(mix).max()
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
