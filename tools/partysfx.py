"""The sounds of 포켓몬 파티, made here from plain waves and noise (ui/components/party/stage.ts `sound`): python3 tools/partysfx.py [name ...] -> client/public/party/sfx/<name>.mp3 (needs numpy, scipy, ffmpeg)."""
import os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt
R = 44100; OUT = os.path.join(os.path.dirname(__file__), '../client/public/party/sfx'); rng = np.random.default_rng(7)
def T(d): return np.arange(int(R * d)) / R
def env(d, a=.004, k=5.0, hold=0.0): t = T(d); return np.minimum(1, t / a) * np.exp(-np.maximum(0, t - hold) * k) * np.minimum(1, (d - t) / .012)
def tone(f0, f1, d, shape='sine', bend=1.0, vib=0.0):
    t = T(d); u = (t / d) ** bend; f = f0 * (f1 / f0) ** u * (1 + vib * np.sin(2 * np.pi * 7 * t)); p = 2 * np.pi * np.cumsum(f) / R
    return {'sine': np.sin(p), 'tri': 2 / np.pi * np.arcsin(np.sin(p)), 'sq': np.tanh(3 * np.sin(p)) * .7, 'fm': np.sin(p + 1.6 * np.sin(2 * p) * np.exp(-t * 9))}[shape]
def noise(d, lo, hi, to=None):
    n = rng.standard_normal(int(R * d)); band = lambda a, b: sosfilt(butter(2, [max(20, a), min(b, 20000)], 'bandpass', fs=R, output='sos'), n)
    if to is None: return band(lo, hi)
    u = T(d) / d; return band(lo, hi) * (1 - u) + band(*to) * u
def mix(*l):
    n = max(int(R * at) + len(s) for at, s in l); o = np.zeros(n)
    for at, s in l: i = int(R * at); o[i:i + len(s)] += s
    return o
def bell(f, d=.5, k=7): return sum(tone(f * m, f * m, d) * env(d, .002, k * q) * g for m, g, q in ((1, 1, 1), (2.01, .4, 1.6), (3.9, .22, 2.6)))
def wood(f, d=.16, k=32): return tone(f, f * .96, d, 'tri') * env(d, .001, k) + tone(f * 2.7, f * 2.6, d) * env(d, .001, k * 2) * .4 + noise(d, 900, 5000) * env(d, .001, 120) * .25
def brass(f, d, k=2.2): return sum(tone(f * m, f * m, d, vib=.004) * g for m, g in ((1, .8), (2, .55), (3, .4), (4, .22), (5, .12))) * env(d, .025, k, d * .55)
C = {'c4': 261.6, 'e4': 329.6, 'g4': 392, 'c5': 523.3, 'e5': 659.3, 'g5': 784, 'a5': 880, 'c6': 1046.5, 'e6': 1318.5, 'g6': 1568}
S = {
 'hop': lambda: tone(260, 620, .2, 'tri', .7) * env(.2, .004, 11),
 'land': lambda: tone(150, 70, .12) * env(.12, .002, 26) + noise(.12, 200, 900) * env(.12, .002, 40) * .3,
 'bump': lambda: mix((0, tone(230, 120, .2, 'tri', .6) * env(.2, .002, 17)), (.03, tone(330, 430, .16, vib=.05) * env(.16, .01, 16) * .4), (0, noise(.06, 200, 1500) * env(.06, .001, 60) * .3)),
 'swing': lambda: noise(.2, 500, 1500, (1800, 5200)) * np.sin(np.pi * T(.2) / .2) ** 2,
 'hit': lambda: mix((0, tone(420, 95, .2, 'sq', .5) * env(.2, .001, 20) * .7), (0, noise(.12, 700, 6000) * env(.12, .001, 42) * .8), (.012, tone(900, 500, .05) * env(.05, .001, 50) * .3)),
 'bighit': lambda: mix((0, tone(300, 48, .5, 'sq', .45) * env(.5, .001, 8)), (0, noise(.3, 300, 5000) * env(.3, .001, 18) * .9), (.07, tone(220, 290, .4, 'tri', vib=.09) * env(.4, .02, 8) * .3)),
 'dash': lambda: noise(.4, 300, 1100, (1500, 6000)) * np.minimum(1, T(.4) / .06) * np.exp(-T(.4) * 6) + tone(180, 420, .4) * env(.4, .02, 9) * .25,
 'charge': lambda: tone(170, 520, .8, 'tri', 1.4, .02) * np.minimum(1, T(.8) / .5) * np.minimum(1, (.8 - T(.8)) / .06) * .8,
 'crack': lambda: mix(*[(q, noise(.09, 1400, 9000) * env(.09, .0008, 70) * g) for q, g in ((0, 1), (.05, .6), (.085, .8), (.15, .45))], (0, tone(700, 260, .1, 'tri') * env(.1, .001, 40) * .5)),
 'splash': lambda: mix((0, noise(.7, 500, 3000, (900, 7000)) * env(.7, .008, 6)), (.02, tone(260, 90, .25) * env(.25, .004, 14) * .6), *[(.16 + i * .06, tone(500 + i * 130, 900 + i * 170, .06) * env(.06, .004, 40) * .22) for i in range(5)]),
 'out': lambda: tone(1150, 210, .75, 'tri', 1.2, .012) * env(.75, .01, 1.6) * .8,
 'tick': lambda: wood(880, .1, 45), 'tock': lambda: wood(1320, .12, 38),
 'go': lambda: mix((0, brass(C['g4'] * 2, .16, 4)), (.13, brass(C['c6'], .55, 3)), (.13, bell(C['e6'], .6, 6) * .35)),
 'over': lambda: mix(*[(i * .11, tone(2350, 2300, .1, vib=.05) * env(.1, .006, 6) * .5) for i in range(2)], (.22, tone(2380, 2250, .5, vib=.05) * env(.5, .006, 3) * .5), (.22, noise(1.0, 3000, 12000) * env(1.0, .002, 4) * .35), (.22, brass(C['c5'], .8, 3) * .5)),
 'boom': lambda: mix((0, tone(150, 34, .9, 'sine', .6) * env(.9, .002, 4.5)), (0, noise(.9, 60, 1800, (40, 400)) * env(.9, .002, 5) * 1.1), (0, noise(.12, 1500, 8000) * env(.12, .001, 36) * .5)),
 'pop': lambda: mix((0, tone(520, 1250, .07, 'sine', .8) * env(.07, .001, 26)), (.05, bell(C['c6'], .25, 16) * .35)),
 'coin': lambda: mix((0, bell(C['e6'], .09, 24) * .7), (.07, bell(C['g6'] * 1.12, .45, 9))), 'coins': lambda: mix(*[(i * .055, bell(C['e6'] * (1 + i * .06), .3, 12) * .6) for i in range(6)]),
 'pay': lambda: mix(*[(i * .07, bell(C['g6'] * (1 - i * .09), .25, 14) * .6) for i in range(4)]),
 'step': lambda: wood(620, .13, 36) * .9, 'dice': lambda: mix(*[(q, wood(900 + (i * 137) % 500, .07, 70) * g) for i, (q, g) in enumerate(((0, 1), (.07, .7), (.12, .8), (.2, .6), (.25, .45), (.33, .35)))]),
 'warp': lambda: mix((0, tone(300, 2400, .5, 'sine', 1.3, .03) * env(.5, .04, 3) * .6), *[(.06 * i, bell(C['c6'] * (1 + .19 * i), .4, 9) * .3) for i in range(7)]),
 'fanfare': lambda: mix(*[(q, brass(C[a], d, 3) * g + brass(C[b], d, 3) * g * .6) for q, a, b, d, g in ((0, 'c5', 'g4', .14, .8), (.14, 'c5', 'g4', .1, .7), (.26, 'e5', 'c5', .14, .8), (.42, 'g5', 'e5', 1.2, 1))], *[(.5 + i * .09, bell(C[n], .8, 5) * .3) for i, n in enumerate(('c6', 'e6', 'g6', 'c6', 'e6', 'g6'))]),
 'wrong': lambda: mix((0, wood(300, .2, 16)), (.15, wood(225, .32, 12))), 'right': lambda: mix((0, wood(C['g5'], .25, 14)), (.1, wood(C['c6'], .4, 10))),
 'bolt': lambda: mix((0, noise(.16, 2200, 14000) * env(.16, .0006, 24)), (.03, noise(1.0, 60, 900, (40, 260)) * env(1.0, .01, 4.4) * 1.3), (0, tone(1900, 120, .14, 'sq', .5) * env(.14, .001, 22) * .4)),
 'zap': lambda: tone(1500, 380, .3, 'sq', 1, .25) * env(.3, .002, 9) * .5 + noise(.3, 2500, 9000) * env(.3, .002, 12) * .4 * (np.sin(2 * np.pi * 46 * T(.3)) > 0),
 'stomp': lambda: mix((0, tone(105, 36, .6, 'sine', .5) * env(.6, .002, 7) * 1.2), (0, noise(.3, 80, 900) * env(.3, .002, 14)), *[(.14 + i * .05, noise(.05, 700, 3000) * env(.05, .001, 70) * .3) for i in range(6)]),
 'snow': lambda: noise(.22, 700, 4200, (300, 1500)) * env(.22, .002, 19), 'throw': lambda: noise(.22, 400, 1600, (900, 3000)) * np.sin(np.pi * T(.22) / .22) * .8 + tone(300, 520, .22) * env(.22, .02, 14) * .2,
 'freeze': lambda: mix(*[(i * .045, bell(1900 * (1 + ((i * 5) % 7) * .13), .3, 14) * .4) for i in range(9)], (0, noise(.5, 4000, 13000) * env(.5, .05, 6) * .4)),
 'switch': lambda: mix((0, wood(260, .1, 40)), (.05, tone(1500, 1450, .08, 'sq') * env(.08, .001, 55) * .35), (.06, wood(180, .16, 26))),
 'trap': lambda: mix((0, tone(330, 120, .5, 'sq', 1, .12) * env(.5, .01, 4) * .6), (0, wood(500, .1, 40))), 'curse': lambda: tone(420, 95, .8, 'fm', 1, .09) * env(.8, .02, 3) * .8,
 'wind': lambda: noise(1.0, 250, 900, (500, 1900)) * np.sin(np.pi * T(1.0)) ** 2, 'roll': lambda: noise(.5, 90, 420) * np.sin(np.pi * T(.5) / .5) * (1 + .4 * np.sin(2 * np.pi * 17 * T(.5))),
 'chop': lambda: mix((0, wood(420, .09, 48)), (.0, noise(.05, 2500, 9000) * env(.05, .0006, 90) * .6)), 'sizzle': lambda: noise(.7, 3500, 11000) * env(.7, .05, 3) * (0.6 + .4 * rng.random(int(R * .7))) * .7, 'ding': lambda: bell(C['a5'] * 2, .9, 4.5),
 'paint': lambda: noise(.12, 500, 2600) * np.sin(np.pi * T(.12) / .12) * .6 + tone(240, 330, .12) * env(.12, .01, 20) * .4, 'fill': lambda: mix(*[(i * .04, wood(C['c5'] * 2 ** (i / 7), .16, 18) * .6) for i in range(8)]),
 'bite': lambda: mix((0, tone(300, 140, .1, 'tri') * env(.1, .002, 26)), (.05, tone(180, 460, .1) * env(.1, .004, 26) * .8)), 'hook': lambda: mix((0, noise(.3, 900, 3500, (2500, 7000)) * env(.3, .01, 8) * .7), (.05, tone(400, 980, .25) * env(.25, .01, 9) * .5)),
 'rail': lambda: mix((0, wood(300, .08, 50)), (.09, wood(300, .08, 50)), (0, noise(.2, 1500, 5000) * env(.2, .01, 16) * .2)), 'cart': lambda: mix((0, wood(190, .2, 22)), (.02, noise(.2, 300, 2500) * env(.2, .002, 20) * .5)),
 'whistle': lambda: tone(2300, 2350, .35, vib=.045) * env(.35, .008, 2) * .5, 'cheer': lambda: noise(1.3, 500, 2600, (700, 3600)) * np.sin(np.pi * T(1.3) / 1.3) ** .7 * (.75 + .25 * np.sin(2 * np.pi * 9 * T(1.3))) * .8,
 'item': lambda: mix((0, bell(C['g5'], .3, 9) * .6), (.08, bell(C['c6'], .3, 9) * .6), (.16, bell(C['e6'], .5, 7) * .7)), 'shield': lambda: mix((0, bell(740, .5, 8)), (0, noise(.08, 1500, 7000) * env(.08, .001, 50) * .4)), 'horn': lambda: brass(C['c4'] * .75, .9, 1.6), 'stone': lambda: mix((0, wood(150, .16, 26)), (0, noise(.12, 300, 1600) * env(.12, .001, 36) * .7)), 'rumble': lambda: noise(1.2, 35, 220) * np.sin(np.pi * T(1.2) / 1.2) * 1.2,
}
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for n in sys.argv[1:] or S:
        s = np.concatenate([np.asarray(S[n](), float), np.zeros(int(R * .03))]); s = s - np.mean(s); s = s / (np.max(np.abs(s)) + 1e-9) * .82
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', '80k', os.path.join(OUT, n + '.mp3')], input=(s * 32767).astype('<i2').tobytes(), check=True)
    print(len(sys.argv[1:] or S), 'sounds', sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1024, 'kB')
