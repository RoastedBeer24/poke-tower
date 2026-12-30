"""리듬 게임의 박자표: works the charts of the rhythm game out of the music itself (client/src/data/rhythm.json).

    python3 tools/rhythm.py <folder with the bgm mp3s> [--look] [song ...]

The tracks are the game's own background music (pokerogue-assets, audio/bgm/<id>.mp3; the game streams them, only the charts are kept here).
Game music is sequenced: one steady tempo. So: (1) how much new sound begins at each moment, in four bands; (2) the tempo and the first beat whose grid
catches most of it, to a thousandth of a beat a minute; (3) the strength of every sixteenth (or triplet) and what the melody does there; (4) from that three charts:
which sixteenths to press (the strong ones, spread evenly over each bar), in which lane (up and down with the melody), what is held (a note that goes on), and pairs on the great accents.
--look prints what was found and how far the notes lie from the real beginnings of sound.
"""
import json, os, subprocess, sys
import numpy as np

SR, HOP, N = 22050, 110, 1024                      # a frame = 4.99 ms
# id: (seconds at most, name)
SONGS = {
  'town': (80, '마을'), 'plains': (92, '평원'), 'meadow': (80, '초원'), 'beach': (92, '해변'), 'snowy_forest': (92, '눈 덮인 숲'), 'space': (92, '우주'), 'volcano': (92, '화산'), 'dojo': (86, '도장'),
  'mystery_encounter_fun_and_games': (60, '놀이마당'), 'mystery_encounter_delibirdy': (92, '딜리버드의 선물'),
  'battle_kanto_gym': (60, '관동 체육관'), 'battle_johto_champion': (70, '성도 챔피언'), 'battle_hoenn_champion_g6': (70, '호연 챔피언'), 'battle_sinnoh_champion': (88, '신오 챔피언'), 'battle_unova_gym': (94, '하나 체육관'),
  'battle_kalos_champion': (90, '칼로스 챔피언'), 'battle_alola_champion': (96, '알로라 챔피언'), 'battle_galar_gym': (100, '가라르 체육관'), 'battle_champion_nemona': (92, '팔데아 챔피언 네모'), 'battle_legendary_zac_zam': (100, '자시안과 자마젠타'),
}
FPS = SR / HOP

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()

def spec(x):
    x = np.concatenate([np.zeros(N // 2, np.float32), x, np.zeros(N, np.float32)]); n = (len(x) - N) // HOP
    w = np.hanning(N).astype(np.float32); out = np.empty((n, N // 2 + 1), np.float32)
    for a in range(0, n, 4000):
        i = np.arange(a, min(n, a + 4000)); out[a:a + len(i)] = np.abs(np.fft.rfft(x[i[:, None] * HOP + np.arange(N)] * w, axis=1))
    return out

BANDS = [(30, 160), (160, 900), (900, 3500), (3500, 10000)]
def flux(S):
    L = np.log1p(20 * S); f = np.arange(S.shape[1]) * SR / N; k = 3; D = np.zeros_like(L); D[k:] = np.maximum(0, L[k:] - np.maximum(L[:-k], np.maximum(np.roll(L, 1, 1)[:-k], np.roll(L, -1, 1)[:-k])))
    B = np.stack([D[:, (f >= a) & (f < b)].mean(1) for a, b in BANDS]); B /= np.percentile(B, 98, axis=1)[:, None] + 1e-9
    return np.minimum(B, 2.0)

def at(e, t): return np.interp(np.asarray(t) * FPS, np.arange(len(e)), e)

def tempo(e, near=None):
    """[beats a minute, first beat in seconds]: the grid of sixteenths (weights by place) that catches the most."""
    e = e - np.convolve(e, np.ones(81) / 81, 'same'); T = len(e) / FPS
    ac = np.fft.irfft(np.abs(np.fft.rfft(e, 2 * len(e))) ** 2)[:int(FPS * 4)]; lag = np.arange(len(ac)) / FPS
    c = [(sum(np.interp(60 / b * m, lag, ac) * w for m, w in ((0.25, .5), (0.5, .8), (1, 1), (2, .8), (4, .6))) * np.exp(-0.5 * (np.log2(b / 132) / 0.55) ** 2), b) for b in np.arange(72, 200, 0.25) if not near or abs(b - near) < 4]
    best = (-1e9, 0, 0)
    for _, b0 in sorted(c, reverse=True)[:6]:
        for span, st in ((0.25, 0.02), (0.02, 0.002)):
            loc = (-1e9, b0, 0)
            for b in np.arange(b0 - span, b0 + span + 1e-9, st):
                p = 60 / b; ph = np.arange(0, p, 0.005); g = np.arange(0, T - p, p); s = at(e, (g[None] + ph[:, None])).mean(1); h = at(e, (g[None] + ph[:, None] + p / 2)).mean(1); q = at(e, (g[None] + ph[:, None] + p / 4)).mean(1); v = s + 0.55 * h + 0.2 * q; i = int(np.argmax(v))
                if v[i] > loc[0]: loc = (v[i], b, ph[i])
            b0 = loc[1]
        pr = np.exp(-0.5 * (np.log2(loc[1] / 135) / 0.6) ** 2)
        if loc[0] * pr > best[0]: best = (loc[0] * pr, loc[1], loc[2])
    return best[1], best[2]

def analyse(path, near=None):
    x = load(path); S = spec(x); B = flux(S); e = 1.1 * B[0] + B[1] + 0.9 * B[2] + 0.6 * B[3]; bpm, off = tempo(e, near); return x, S, B, e, bpm, off

def drift(e, bpm, off):
    """How far the beat lies from its grid, in ms, in eight parts of the song."""
    T = len(e) / FPS; p = 60 / bpm / 2; r = []
    for i in range(8):
        g = np.arange(off, T - 1, p); g = g[(g > T * i / 8) & (g < T * (i + 1) / 8)]
        if len(g) < 6: r.append(None); continue
        d = np.arange(-0.07, 0.0701, 0.0025); r.append(int(round(1000 * d[int(np.argmax([at(e, g + q).mean() for q in d]))])))
    return r

# ---------------- the charts ----------------
LEVELS = [('easy', 0.40, 1.55, 0.03), ('normal', 0.205, 2.9, 0.09), ('hard', 0.118, 4.7, 0.17)]   # least gap in seconds, notes a second, share of pairs

def pitch(S, t0, t1):
    """The melody's note over a stretch: the tone whose overtones carry the most between 260 and 2100 Hz (in half tones)."""
    a, b = int(t0 * FPS), max(int(t0 * FPS) + 2, int(t1 * FPS)); m = S[a:b].mean(0); n = np.arange(60, 97); f = 440 * 2 ** ((n - 69) / 12); fr = np.arange(S.shape[1]) * SR / N
    v = sum(np.interp(f * k, fr, m) * w for k, w in ((1, 1), (2, .6), (3, .35))) - 0.5 * np.interp(f / 2, fr, m); i = int(np.argmax(v)); return int(n[i]), float(v[i])

MEMO = {}
def tone(S, a, memo=MEMO):
    key = (id(S), a)
    if key not in memo:
        f = 440 * 2 ** ((a - 69) / 12) * N / SR; i = int(f); memo[key] = S[:, max(0, i - 1):i + 3].max(1)
    return memo[key]

def chart(S, B, e, bpm, off, end):
    MEMO.clear(); beat = 60 / bpm; tr = at(e, np.arange(off, end - 2, beat)[:, None] + beat * np.array([1 / 3, 2 / 3])).mean(); qu = at(e, np.arange(off, end - 2, beat)[:, None] + beat * np.array([1 / 4, 3 / 4])).mean()
    div = 3 if tr > qu * 1.35 else 4; step = beat / div; n = int((end - off) / step); g = off + np.arange(n) * step
    near = np.stack([at(e, g + d) for d in (-0.012, -0.005, 0, 0.005, 0.012)]); st = near.max(0); lo = np.stack([at(B[0], g + d) for d in (-0.01, 0, 0.01)]).max(0); mid = np.stack([at(B[1] + B[2], g + d) for d in (-0.01, 0, 0.01)]).max(0)
    # the first beat of a bar: where the bass falls the hardest, of four beats
    down = max(range(4), key=lambda q: lo[q * div::4 * div].mean() + 0.4 * st[q * div::4 * div].mean()); bar = 4 * div; loc = np.convolve(st, np.ones(4 * bar + 1) / (4 * bar + 1), 'same') + 1e-6
    pos = (np.arange(n) - down * div) % bar; w = np.where(pos % div == 0, 0.5, np.where((div == 4) & (pos % 2 == 0), 0.22, 0.0)) + np.where(pos == 0, 0.25, 0) ; rel = st / loc; ps = [pitch(S, t + 0.012, t + max(0.06, step * 0.9)) for t in g]
    lvl = np.array([S[int(t * FPS):int((t + step) * FPS) + 1].mean() for t in g]); quiet = lvl < 0.06 * np.percentile(lvl, 90)
    out = []
    for name, gap, dens, pair in LEVELS:
        need = max(1, int(np.ceil(gap / step - 1e-6))); sc = 0.75 * rel + 0.35 * mid / (mid.mean() + 1e-6) + w * (1.3 if name == 'easy' else 1.0); on = np.zeros(n, bool)
        for b0 in range(down * div - bar, n, bar):
            q = [k for k in range(max(0, b0), min(n, b0 + bar)) if g[k] > 0.35 and g[k] < end - 1.0 and not quiet[k] and st[k] > 0.30 * loc[k]];
            if not q: continue
            busy = np.clip(st[q].sum() / (loc.mean() * bar), 0.55, 1.35); top = int(round(dens * bar * step * busy)); 
            for k in sorted(q, key=lambda k: -sc[k]):
                if top <= 0: break
                if sc[k] < 0.62 or on[max(0, k - need + 1):k + need].any(): continue
                on[k] = True; top -= 1
        idx = np.flatnonzero(on); notes = []; free = [-1] * 4; last = -1; hand = 0; rest = 0; held = (-1, -1)
        for m, k in enumerate(idx):
            # in which lane: how high the melody stands among the notes around it
            a = ps[k][0]; r = [ps[q][0] for q in idx[max(0, m - 6):m + 7]]; u, v = min(r), max(r); lane = 1 if v == u else int(np.clip(round((a - u) / (v - u) * 3), 0, 3)); before = ps[idx[m - 1]][0] if m else a; dt = (k - idx[m - 1]) * step if m else 9
            if m and lane == last and (a != before or dt < 0.24): lane = int(np.clip(last + (1 if a > before or (a == before and hand) else -1), 0, 3)); hand ^= 1
            if m and lane == last and dt < 0.24: lane = last + 1 if last == 0 else last - 1
            if held[1] >= k: other = (2, 3) if held[0] < 2 else (0, 1); lane = other[lane % 2] if other[lane % 2] != last or dt > 0.3 else other[1 - lane % 2]
            elif free[lane] >= k: lane = lane + 1 if lane < 3 else 2
            # held as long as the tone itself goes on, whatever plays around it
            row = tone(S, a); v = [row[int((off + q * step + 0.02) * FPS):int((off + (q + 1) * step) * FPS) + 1].mean() for q in range(k, min(n, k + 2 * bar)) if (off + (q + 1) * step) < end - 0.8]; L = 0
            while L + 1 < len(v) and v[L + 1] > 0.42 * v[0] and v[L + 1] < 1.45 * v[L]: L += 1
            inside = [q for q in idx[m + 1:m + 40] if q <= k + L]; hold = 0
            if L * step >= 0.55 and k >= rest:
                most = {'easy': 0, 'normal': 2.7, 'hard': 4.2}[name]
                if inside and len(inside) / (L * step) > most: L = int(inside[0] - k - 1)
                if L * step >= 0.45: hold = min(L, 2 * bar); rest = k + hold + bar // 2
            if hold: held = (lane, k + hold)
            notes.append([int(k), lane, int(hold)]); free[lane] = k + hold; last = lane
        # pairs on the great accents
        acc = sorted(range(len(notes)), key=lambda m: -(rel[notes[m][0]] + (0.8 if pos[notes[m][0]] == 0 else 0.3 if pos[notes[m][0]] % div == 0 else -0.5) + 0.5 * lo[notes[m][0]])); add = []; left = int(len(notes) * pair)
        for m in acc:
            if left <= 0: break
            k, l, h = notes[m]; o = 3 - l
            if any(k2 <= k + h + need and k2 + h2 >= k - need and k2 != k for k2, l2, h2 in notes if l2 == o or h2) or any(abs(k2 - k) < 2 * need for k2, _, _ in add): continue
            add.append([k, o, h]); left -= 1
        out.append(sorted(notes + add))
        # a held note lets go well before its lane is asked for again
        for q in notes:
            if not q[2]: continue
            nx = [k2 for k2, l2, _ in notes if l2 == q[1] and k2 > q[0]]; room = int(np.ceil({'easy': 0.3, 'normal': 0.22, 'hard': 0.15}[name] / step))
            if nx and q[0] + q[2] > min(nx) - room: q[2] = max(0, min(nx) - room - q[0])
            if q[2] * step < 0.3: q[2] = 0
    return div, step, down, out

def pack(notes):
    """(step from the note before, lane, how long held) as text: two or three letters of base 36 a note."""
    d = '0123456789abcdefghijklmnopqrstuvwxyz'; s = ''; k0 = 0
    for k, l, h in notes:
        q = k - k0; k0 = k
        while q > 35: s += 'z-'; q -= 35
        s += d[q] + ('0123'[l] if not h else 'abcd'[l] + d[min(35, h)])
    return s

def report(e, off, step, notes, name):
    t = np.array(sorted({k for k, _, _ in notes})) * step + off; d = np.arange(-0.05, 0.0501, 0.0025); q = [at(e, t + v).mean() for v in d]; lane = np.bincount([l for _, l, _ in notes], minlength=4); gaps = np.diff(t)
    print(f'   {name:6s} {len(notes):4d} notes {len(notes) / (t[-1] - t[0]):4.1f}/s  holds {sum(h > 0 for *_, h in notes):3d}  lanes {lane.tolist()}  least gap {gaps.min() * 1000:4.0f} ms  longest rest {gaps.max():4.1f} s  best shift {1000 * d[int(np.argmax(q))]:+.0f} ms  strength {at(e, t).mean() / e.mean():.1f}x')

if __name__ == '__main__':
    d = sys.argv[1]; look = '--look' in sys.argv; one = [a for a in sys.argv[2:] if not a.startswith('--')]; here = os.path.dirname(os.path.abspath(__file__)); file = os.path.join(here, '../client/src/data/rhythm.json')
    done = json.load(open(file)) if os.path.exists(file) else {}
    for f, (most, name) in SONGS.items():
        if one and f not in one: continue
        x, S, B, e, bpm, off = analyse(os.path.join(d, f + '.mp3')); T = len(x) / SR; beat = 60 / bpm; end = T
        if T > most + 4: end = off + round((most - off) / (4 * beat)) * 4 * beat
        div, step, down, c = chart(S, B, e, bpm, off, end); print(f'{f} {name} {bpm:.3f} bpm, {end:.0f} of {T:.0f} s, {div} a beat, bar from beat {down}, drift {drift(e, bpm, off)}')
        for (n, *_), q in zip(LEVELS, c): report(e, off, step, q, n)
        nps = [len(q) / (end - off) for q in c]; done[f] = {'name': name, 'bpm': round(bpm, 3), 'off': round(off, 4), 'div': div, 'bar': down, 'end': round(end, 2), 'full': bool(end >= T - 0.01), 'charts': [pack(q) for q in c]}
    json.dump({k: done[k] for k in SONGS if k in done}, open(file, 'w'), ensure_ascii=False, separators=(',', ':')); print(os.path.getsize(file), 'bytes', len(done), 'songs')
