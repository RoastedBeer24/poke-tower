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
BW='블랙·화이트'; B2='블랙2·화이트2'; XY='X·Y'; OR='오메가루비·알파사파이어'; SM='썬·문'; US='울트라썬·울트라문'; SS='소드·실드'; SV='스칼렛·바이올렛'; HG='하트골드·소울실버'; BD='브릴리언트 다이아몬드·샤이닝 펄'; EO='불가사의 던전 하늘의 탐험대'; RT='불가사의 던전 구조대DX'; PR='포켓로그'
# id: (name, game, where and whom it belongs to, kind, composer of a fan-made piece)
SONGS = {
  'town': ('랜덤 던전 테마 3', EO, '던전을 탐험할 때', 'md'), 'meadow': ('하늘 꼭대기 숲', EO, '던전 「하늘 꼭대기 숲」', 'md'), 'dojo': ('텅구리 도장', EO, '보물마을의 텅구리 도장', 'md'), 'mystery_encounter_fun_and_games': ('푸크린 길드', EO, '푸크린의 길드', 'md'),
  'grass': ('사과의 숲', EO, '던전 「사과의 숲」', 'md'), 'mountain': ('뿔산', EO, '던전 「뿔산」', 'md'), 'temple': ('파수꾼의 동굴', EO, '던전 「파수꾼의 동굴」', 'md'), 'factory': ('숨겨진 유적', EO, '던전 「숨겨진 유적」', 'md'), 'badlands': ('불모의 계곡', EO, '던전 「불모의 계곡」', 'md'),
  'menu': ('포켓몬 세계에 온 것을 환영한다!', EO, '게임을 시작할 때', 'md'), 'end_summit': ('천공의 탑 꼭대기', RT, '던전 「천공의 탑」의 꼭대기', 'md'),
  'battle_kanto_gym': ('관동 체육관 배틀', B2, '포켓몬 월드 토너먼트의 관동 체육관 관장', 'gym'), 'battle_johto_gym': ('성도 체육관 배틀', B2, '포켓몬 월드 토너먼트의 성도 체육관 관장', 'gym'), 'battle_hoenn_gym': ('호연 체육관 배틀', B2, '포켓몬 월드 토너먼트의 호연 체육관 관장', 'gym'), 'battle_sinnoh_gym': ('신오 체육관 배틀', B2, '포켓몬 월드 토너먼트의 신오 체육관 관장', 'gym'),
  'battle_unova_gym': ('하나 체육관 배틀', BW, '하나지방 체육관 관장', 'gym'), 'battle_kalos_gym': ('칼로스 체육관 배틀', XY, '칼로스지방 체육관 관장', 'gym'), 'battle_galar_gym': ('가라르 체육관 배틀', SS, '가라르지방 체육관 관장', 'gym'), 'battle_paldea_gym': ('팔데아 체육관 배틀', SV, '팔데아지방 체육관 관장', 'gym'),
  'battle_unova_elite': ('하나 사천왕 배틀', BW, '하나지방 사천왕', 'elite'), 'battle_kalos_elite': ('칼로스 사천왕 배틀', XY, '칼로스지방 사천왕', 'elite'), 'battle_alola_elite': ('알로라 사천왕 배틀', SM, '알로라지방 사천왕', 'elite'), 'battle_paldea_elite': ('팔데아 사천왕 배틀', SV, '팔데아지방 사천왕', 'elite'), 'battle_bb_elite': ('블루베리 리그 사천왕 배틀', SV, '블루베리 아카데미의 리그 사천왕', 'elite'),
  'battle_kanto_champion': ('관동 챔피언 배틀', B2, '포켓몬 월드 토너먼트의 관동 챔피언', 'champ'), 'battle_johto_champion': ('성도 챔피언 배틀', B2, '포켓몬 월드 토너먼트의 성도 챔피언', 'champ'), 'battle_hoenn_champion_g6': ('호연 챔피언 배틀', OR, '챔피언 성호', 'champ'), 'battle_sinnoh_champion': ('신오 챔피언 배틀', B2, '챔피언 난천', 'champ'),
  'battle_champion_alder': ('하나 챔피언 배틀 (노간주)', BW, '챔피언 노간주', 'champ'), 'battle_champion_iris': ('하나 챔피언 배틀 (아이리스)', B2, '챔피언 아이리스', 'champ'), 'battle_kalos_champion': ('칼로스 챔피언 배틀', XY, '챔피언 카르네', 'champ'), 'battle_alola_champion': ('알로라 챔피언 배틀', US, '알로라 포켓몬리그의 챔피언전', 'champ'),
  'battle_galar_champion': ('가라르 챔피언 배틀', SS, '챔피언 단델', 'champ'), 'battle_champion_geeta': ('챔피언 테사 배틀', SV, '톱 챔피언 테사', 'champ'), 'battle_champion_nemona': ('챔피언 네모 배틀', SV, '챔피언 랭크 네모', 'champ'), 'battle_champion_kieran': ('챔피언 카지 배틀', SV, '블루베리 리그 챔피언 카지', 'champ'),
  'battle_wild': ('야생 포켓몬 배틀', BW, '하나지방의 야생 포켓몬', 'rival'), 'battle_wild_strong': ('강한 야생 포켓몬 배틀', BW, '짙은 풀숲에서 만난 강한 야생 포켓몬', 'rival'), 'battle_trainer': ('트레이너 배틀', BW, '하나지방의 포켓몬 트레이너', 'rival'), 'battle_rival': ('라이벌 배틀', BW, '체렌과 벨', 'rival'), 'battle_rival_3': ('N 최종전 배틀', BW, 'N과의 마지막 배틀', 'rival'), 'battle_jacinthe': ('유카리 배틀', 'LEGENDS Z-A', '유카리', 'rival'),
  'battle_legendary_lugia': ('루기아 배틀', HG, '루기아', 'legend'), 'battle_legendary_gro_kyo': ('그란돈 · 가이오가 배틀', OR, '원시그란돈과 원시가이오가', 'legend'), 'battle_legendary_res_zek': ('레시라무 · 제크로무 배틀', BW, '레시라무와 제크로무', 'legend'), 'battle_legendary_xern_yvel': ('제르네아스 · 이벨타르 배틀', XY, '제르네아스와 이벨타르', 'legend'),
  'battle_legendary_ub': ('울트라비스트 배틀', SM, '울트라비스트', 'legend'), 'battle_legendary_ultra_nec': ('울트라네크로즈마 배틀', US, '울트라네크로즈마', 'legend'), 'battle_legendary_zac_zam': ('자시안 · 자마젠타 배틀', SS, '자시안과 자마젠타', 'legend'), 'battle_legendary_birds_galar': ('가라르 전설의 새 배틀', SS, '가라르의 프리져 · 썬더 · 파이어', 'legend'),
  'battle_legendary_kor_mir': ('에리어 제로 배틀', SV, '에리어 제로 깊은 곳', 'legend'), 'battle_legendary_loyal_three': ('세벗들 배틀', SV, '조타구 · 이야후 · 기로치', 'legend'), 'battle_legendary_ogerpon': ('오거폰 배틀', SV, '오거폰', 'legend'),
  'battle_rocket_boss': ('비주기 배틀', US, '레인보우로켓단 보스 비주기', 'evil'), 'battle_aqua_magma_boss': ('아강 · 마적 배틀', OR, '아쿠아단 보스 아강과 마그마단 보스 마적', 'evil'), 'battle_final': ('게치스 배틀', BW, '플라스마단의 게치스', 'evil'), 'battle_colress': ('아크로마 배틀', B2, '플라스마단의 아크로마', 'evil'),
  'battle_flare_boss': ('플라드리 배틀', XY, '플레어단 보스 플라드리', 'evil'), 'battle_skull_grunt': ('스컬단 배틀', SM, '스컬단 조무래기', 'evil'), 'battle_skull_boss': ('구즈마 배틀', SM, '스컬단 보스 구즈마', 'evil'), 'battle_aether_boss': ('루자미네 배틀', SM, '에테르재단 대표 루자미네', 'evil'), 'battle_oleana': ('올리브 배틀', SS, '매크로코스모스의 올리브', 'evil'),
  'battle_star_grunt': ('스타단 배틀', SV, '스타단 조무래기', 'evil'), 'battle_star_boss': ('카시오페아 배틀', SV, '스타단의 카시오페아', 'evil'),
  'plains': ('Route 888', PR, '평원', 'fan', 'Firel'), 'space': ('Aether', PR, '우주', 'fan', 'Firel'), 'volcano': ('Twisturn Volcano', PR, '화산', 'fan', 'Firel'), 'beach': ('Cloud Nine Coasts', PR, '해변', 'fan', 'Andr06 · MattCello · Veilure'), 'snowy_forest': ('소리없이 내리는 눈', PR, '눈 덮인 숲', 'fan', 'Bird_Obsession'), 'mystery_encounter_delibirdy': ('DeliDelivery!', PR, '딜리버드와의 만남', 'fan', 'Firel'),
  'title': ('PokéRogue', PR, '제목 화면', 'fan', 'Firel'), 'power_plant': ('기어르', PR, '발전소', 'fan', 'Firel'), 'desert': ('Far Sands', PR, '사막', 'fan', 'Firel'), 'ice_cave': ('-50°C', PR, '얼음 동굴', 'fan', 'Firel'), 'seabed': ('Seabed', PR, '해저', 'fan', 'Firel'), 'cave': ('Subterrene Echoes', PR, '동굴', 'fan', 'Bird_Obsession'), 'jungle': ('정글', PR, '정글', 'fan', 'Lmz'),
  'island': ('햇살에 물든 해변', PR, '섬', 'fan', 'MattCello'), 'halloween_title': ('SpookyRogue', PR, '핼러윈의 제목 화면', 'fan', 'Veilure · Andr06'), 'winter_title': ('포근한 크리스마스', PR, '겨울의 제목 화면', 'fan', 'Andr06'),
}
# where a track starts over once it has come to its end, in seconds (PokeRogue's own numbers: audio-manager.ts, biome-bgm-loop-points.json)
LOOP = {'town': 7.288, 'meadow': 3.891, 'dojo': 6.205, 'mystery_encounter_fun_and_games': 4.78, 'grass': 1.995, 'mountain': 4.018, 'temple': 2.547, 'factory': 4.985, 'badlands': 17.79, 'end_summit': 30.025, 'battle_kanto_gym': 13.857, 'battle_johto_gym': 12.911, 'battle_hoenn_gym': 12.379, 'battle_sinnoh_gym': 13.122, 'battle_unova_gym': 19.145, 'battle_kalos_gym': 44.81, 'battle_galar_gym': 171.262, 'battle_paldea_gym': 127.489, 'battle_unova_elite': 17.73, 'battle_kalos_elite': 12.34, 'battle_alola_elite': 19.212, 'battle_paldea_elite': 12.77, 'battle_bb_elite': 19.434, 'battle_kanto_champion': 13.95, 'battle_johto_champion': 23.498, 'battle_hoenn_champion_g6': 11.762, 'battle_sinnoh_champion': 12.235, 'battle_champion_alder': 27.653, 'battle_champion_iris': 10.145, 'battle_kalos_champion': 10.38, 'battle_alola_champion': 13.025, 'battle_galar_champion': 61.635, 'battle_champion_geeta': 37.447, 'battle_champion_nemona': 14.914, 'battle_champion_kieran': 7.206, 'battle_wild': 12.703, 'battle_wild_strong': 13.94, 'battle_trainer': 13.686, 'battle_rival': 14.11, 'battle_rival_3': 17.586, 'battle_jacinthe': 30.188, 'battle_legendary_lugia': 19.77, 'battle_legendary_gro_kyo': 10.547, 'battle_legendary_res_zek': 18.329, 'battle_legendary_xern_yvel': 26.468, 'battle_legendary_ub': 9.818, 'battle_legendary_ultra_nec': 10.344, 'battle_legendary_zac_zam': 11.424, 'battle_legendary_birds_galar': 0.175, 'battle_legendary_kor_mir': 6.442, 'battle_legendary_loyal_three': 6.5, 'battle_legendary_ogerpon': 14.335, 'battle_rocket_boss': 9.115, 'battle_aqua_magma_boss': 14.847, 'battle_final': 16.453, 'battle_colress': 12.234, 'battle_flare_boss': 8.085, 'battle_skull_grunt': 20.87, 'battle_skull_boss': 13.13, 'battle_aether_boss': 11.33, 'battle_oleana': 14.11, 'battle_star_grunt': 133.362, 'battle_star_boss': 25.764, 'plains': 17.485, 'space': 20.036, 'volcano': 17.637, 'beach': 14.682, 'snowy_forest': 3.814, 'mystery_encounter_delibirdy': 82.28, 'title': 46.5, 'power_plant': 9.447, 'desert': 9.02, 'ice_cave': 0, 'seabed': 2.6, 'cave': 0.915, 'jungle': 0, 'island': 0.484, 'halloween_title': 24.03, 'winter_title': 20.57}
# what is played of the long ones: (from, to) in seconds of the file. The rest are played whole.
PART = {'battle_galar_gym': (136.98, 267), 'battle_star_grunt': (0, 133.36), 'mystery_encounter_delibirdy': (0, 82.28), 'factory': (0, 89)}
# the tempo, where the usual search takes a third too few
NEAR = {'battle_champion_alder': 174}
LEAST, FADE = 88, 3.6                               # a short track goes round again until it is so long; it dies away over so many seconds
FPS = SR / HOP
EARLY = 0.006                                       # what `flux` calls the beginning lies so much before the sound begins (measured on made-up drums and tones)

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

def straighten(e, bpm, off, end):
    """The grid laid through the real beginnings of sound: a line through how far each stretch of the song lies from it."""
    for _ in range(2):
        p = 60 / bpm / 2; T = min(len(e) / FPS - 1, end); w = max(8.0, T / 12); ts, ds, ws = [], [], []; d = np.arange(-0.03, 0.0301, 0.001)
        for a in np.arange(0, T - w / 2, w):
            g = np.arange(off, T, p); g = g[(g >= a) & (g < a + w)]
            if len(g) < 8: continue
            v = np.array([at(e, g + q).mean() for q in d]); i = int(np.argmax(v)); ts.append(g.mean()); ds.append(d[i]); ws.append(max(0, v[i] / (v.mean() + 1e-9) - 1.05))
        if len(ts) < 4 or sum(ws) <= 0: return bpm, off
        ts, ds, ws = map(np.array, (ts, ds, ws)); m = np.median(ds); ws = ws * (np.abs(ds - m) < 0.016)
        if ws.sum() <= 0: return bpm, off
        k, c = np.polyfit(ts, ds, 1, w=np.sqrt(ws)); k = float(np.clip(k, -4e-4, 4e-4)); off, bpm = off + c + k * off, bpm / (1 + k)
    while off < 0: off += 60 / bpm
    return bpm, off

# How dear each place of a bar is: on the beat, half way, between (by level). The easy chart keeps to the beat, the hard one follows whatever sounds.
PLACE = [(0.95, -0.15, -2.0), (0.55, 0.30, -0.35), (0.35, 0.18, 0.0)]
ALIKE = 0.74

def chart(S, B, e, bpm, off, end):
    """Three charts. What sounds the same is played the same: bars that repeat (rhythm and tune) share one pattern, made from all of them together."""
    MEMO.clear(); beat = 60 / bpm; tr = at(e, np.arange(off, end - 2, beat)[:, None] + beat * np.array([1 / 3, 2 / 3])).mean(); qu = at(e, np.arange(off, end - 2, beat)[:, None] + beat * np.array([1 / 4, 3 / 4])).mean()
    div = 3 if tr > qu * 1.35 else 4; step = beat / div; n = int((end - off) / step); g = off + np.arange(n) * step
    peak = lambda b: np.stack([at(b, g + d) for d in (-0.012, -0.006, 0, 0.006, 0.012)]).max(0)
    st = peak(e); F = np.stack([peak(b) for b in B]); lo, mid = F[0], F[1] + F[2]; bar = 4 * div
    down = max(range(4), key=lambda q: lo[q * div::bar].mean() + 0.4 * st[q * div::bar].mean() + 0.25 * F[1][q * div::bar].mean()); b0 = down * div; loc = np.convolve(st, np.ones(4 * bar + 1), 'same') / np.convolve(np.ones(n), np.ones(4 * bar + 1), 'same') + 1e-6
    lvl = np.array([S[int(t * FPS):int((t + step) * FPS) + 1].mean() for t in g]); quiet = lvl < 0.06 * np.percentile(lvl, 90)
    # the tune: which half tones sound at each step
    tones = np.stack([[tone(S, a)[int((t + 0.01) * FPS):int((t + step * 0.95) * FPS) + 1].mean() for t in g] for a in range(60, 97)]); tones = tones - 0.6 * np.median(tones, 0); tones = np.maximum(tones, 0); C = np.stack([tones[k::12].sum(0) for k in range(12)])
    # ---- which bars are the same
    starts = [b for b in range(b0 - bar if b0 else 0, n, bar)]; cut = lambda M, b: np.stack([M[:, k] if 0 <= k < n else np.zeros(len(M)) for k in range(b, b + bar)], 1)
    def unit(L): V = np.stack([v.ravel() for v in L]); V = V - V.mean(0); return V / (np.linalg.norm(V, axis=1)[:, None] + 1e-9)
    VF, VC = unit([cut(F, b) for b in starts]), unit([cut(C, b) for b in starts]); sim = np.minimum(VF @ VF.T + 0.06, VC @ VC.T); rep = list(range(len(starts)))
    for i in range(len(starts)):
        o = [j for j in range(i) if rep[j] == j and sim[i, j] > ALIKE]
        if o: rep[i] = max(o, key=lambda j: sim[i, j])
    pool = {r: [i for i in range(len(starts)) if rep[i] == r] for r in set(rep)}
    def share(v):
        o = np.array(v, float)
        for r, l in pool.items():
            if len(l) < 2: continue
            m = np.nanmean([[v[k] if 0 <= k < n else np.nan for k in range(starts[i], starts[i] + bar)] for i in l], 0)
            for i in l:
                for q in range(bar):
                    if 0 <= starts[i] + q < n: o[starts[i] + q] = m[q]
        return o
    import warnings; warnings.simplefilter('ignore', RuntimeWarning)
    rel = share(st / loc); body = share(mid / (np.convolve(mid, np.ones(4 * bar + 1) / (4 * bar + 1), 'same') + 1e-6)); bass = share(lo); level = share(np.convolve(lvl, np.ones(bar) / bar, 'same') / (np.percentile(lvl, 75) + 1e-9)); busyness = share(np.convolve(st, np.ones(bar) / bar, 'same') / (st.mean() + 1e-9))
    TN = np.stack([share(t) for t in tones]); high = np.argmax(TN * (1 + 0.012 * np.arange(len(TN)))[:, None], 0) + 60; pos = (np.arange(n) - b0) % bar; out = []
    for lv, (name, gap, dens, pair) in enumerate(LEVELS):
        need = max(1, int(np.ceil(gap / step - 1e-6))); w = np.where(pos % div == 0, PLACE[lv][0], np.where((div == 4) & (pos % 2 == 0), PLACE[lv][1], PLACE[lv][2])) + np.where(pos == 0, 0.3, 0) + np.where((pos % (2 * div) == 0) & (pos > 0), 0.1, 0)
        sc = 0.8 * rel + 0.3 * np.minimum(body, 2.5) + w; made = {}; notes = []; use = np.zeros(4)
        for i, b in enumerate(starts):
            r = rep[i]; before = notes[-3:]
            if r not in made:
                ks = [k for k in range(max(0, b), min(n, b + bar)) if g[k] > 0.35 and g[k] < end - 1.0 and not quiet[k] and rel[k] > (0.30 if lv else 0.34)]; on = []
                if ks:
                    heat = float(np.clip(0.55 * np.mean(busyness[ks]) + 0.45 * np.mean(level[ks]), 0.6, 1.3)); top = int(round(dens * bar * step * heat)); most = max(sc[ks])
                    for k in sorted(ks, key=lambda k: -sc[k]):
                        if len(on) >= top: break
                        if sc[k] < max(0.62, 0.3 * most) or any(abs(k - q) < need for q in on): continue
                        on.append(k)
                made[r] = lay(sorted(on), b, before, high, rel, bass, pos, div, step, need, pair, name, S, off, end, n, use, bar)
            for q, l, h in made[r]:
                k = b + q
                if not 0 <= k < n or not 0.35 < g[k] < end - 1.0: continue
                # where two patterns meet: never on top of a held note, never the same finger twice in no time
                prev = [x for x in notes[-6:] if x[1] == l]
                if any(x[0] == k for x in prev) : continue
                hit = [x for x in prev if x[0] + x[2] + (1 if x[2] else 0) >= k]
                for x in hit: x[2] = 0
                if any(k - x[0] < need for x in notes[-3:] if x[0] != k): continue
                close = [x for x in notes[-3:] if x[1] == l and (k - x[0]) * step < 0.2 and not x[2]]
                if close and not any(q2 == q and l2 != l for q2, l2, _ in made[r]):
                    busy = {x[1] for x in notes[-6:] if x[0] + x[2] >= k or (k - x[0]) * step < 0.2}; free = [o for o in (l + 1, l - 1, l + 2, l - 2, l + 3, l - 3) if 0 <= o < 4 and o not in busy]
                    if free: l = free[0]
                notes.append([k, l, h])
                if r != i: use[l] += 1
        out.append(sorted(notes))
        # a held note lets go well before its lane is asked for again, or before the song ends
        for q in notes:
            if not q[2]: continue
            nx = [k2 for k2, l2, _ in notes if l2 == q[1] and k2 > q[0]]; room = int(np.ceil({'easy': 0.3, 'normal': 0.22, 'hard': 0.15}[name] / step)); q[2] = min(q[2], int((end - 0.8 - off) / step) - q[0])
            if nx and q[0] + q[2] > min(nx) - room: q[2] = max(0, min(nx) - room - q[0])
            if q[2] * step < 0.3: q[2] = 0
    return div, step, down, out

def lay(on, b, before, high, rel, bass, pos, div, step, need, pair, name, S, off, end, n, use, bar):
    """One bar's notes in their lanes: up and down with the tune, both hands kept busy, long tones held, pairs on the accents."""
    out = []; past = [(k - b, l, h) for k, l, h in before]; tune = [high[k] for k in on]; lo_, hi_ = (min(tune), max(tune)) if tune else (0, 0); hold_to = max((k + h for k, _, h in past if h), default=-99); hold_lane = next((l for k, l, h in reversed(past) if h), -1); rest = -99
    for m, k in enumerate(on):
        q = k - b; a = tune[m]; aim = 1.5 if hi_ - lo_ < 2 else (a - lo_) / (hi_ - lo_) * 3; best = None; seq = past + out; last = seq[-1] if seq else None; dt = (q - last[0]) * step if last else 9; go = 0 if not m else np.sign(a - tune[m - 1]); go2 = 0
        for l in range(4):
            c = 0.55 * abs(l - aim) + 1.1 * (use[l] - use.mean()) / (use.mean() + 4)
            if hold_to >= q and (l == hold_lane or l // 2 == hold_lane // 2): c += 9 if l == hold_lane else 3
            if last:
                if l == last[1]: c += 6 if dt < 0.2 else 2.2 if dt < 0.3 else (0 if go == 0 else 1.2)
                elif go and np.sign(l - last[1]) != go: c += 0.9
                elif go == 0 and m and dt >= 0.3: c += 0.5
                if dt < 0.22 and l // 2 == last[1] // 2: c += 0.45 + (1.6 if len(seq) > 1 and seq[-2][1] // 2 == l // 2 and (last[0] - seq[-2][0]) * step < 0.22 else 0)
            if best is None or c < best[0]: best = (c, l)
        l = best[1]; h = 0
        # held as long as the tone itself goes on, whatever plays around it
        row = tone(S, int(a)); v = [row[int((off + x * step + 0.02) * FPS):int((off + (x + 1) * step) * FPS) + 1].mean() for x in range(k, min(n, k + bar + div)) if (off + (x + 1) * step) < end - 0.8]; L = 0
        while L + 1 < len(v) and v[L + 1] > 0.42 * v[0] and v[L + 1] < 1.45 * v[L]: L += 1
        inside = [x for x in on[m + 1:] if x <= k + L]
        if L * step >= 0.5 and q >= rest and hold_to < q:
            most = {'easy': 0, 'normal': 2.7, 'hard': 4.2}[name]
            if inside and len(inside) / (L * step) > most: L = int(inside[0] - k - 1)
            L = L // (div // 2 if div == 4 else 1) * (div // 2 if div == 4 else 1)
            if L * step >= 0.45: h = min(L, bar); rest = q + h + div; hold_to = q + h; hold_lane = l
        out.append((q, l, h)); use[l] += 1
    # pairs on the great accents: the two hands together
    left = int(round(len(out) * pair)); add = []
    for q, l, h in sorted(out, key=lambda x: -(rel[b + x[0]] + (0.8 if pos[b + x[0]] == 0 else 0.35 if pos[b + x[0]] % div == 0 else -0.6) + 0.5 * bass[b + x[0]])):
        if left <= 0: break
        o = 3 - l
        if rel[b + q] < 1.1 or any((l2 == o and abs(q2 - q) <= max(need, 1)) or (h2 and q2 <= q + h and q2 + h2 >= q and q2 != q) for q2, l2, h2 in past + out) or any(abs(q2 - q) < 2 * need for q2, _, _ in add) or any(0 < abs(q2 - q) * step < 0.15 for q2, _, _ in out): continue
        add.append((q, o, h)); left -= 1
    return sorted(out + add)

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

def laid(x, id):
    """What one hears: the track from where it begins to its end and on through the loop. [sound, from, loop from, loop to] (seconds of the file)."""
    T = len(x) / SR; a, z = PART.get(id, (0, T)); z = min(z, T); l = LOOP.get(id); cut = lambda p, q: x[int(round(p * SR)):int(round(q * SR))]
    if z < T - 1: return cut(a, T), a, None, None, z - a                 # goes on by itself
    if l is None or l > z - 15: return cut(a, z), a, None, None, z - a - FADE
    y = cut(a, z)
    while len(y) / SR < LEAST + 40: y = np.concatenate([y, cut(l, z)])
    return y, a, l, z, max(z - a, LEAST)

def build(folder, id):
    x = load(os.path.join(folder, id + '.mp3')); y, a, l, z, want = laid(x, id); near = NEAR.get(id); S = spec(y); B = flux(S); e = 1.1 * B[0] + B[1] + 0.9 * B[2] + 0.6 * B[3]
    once = e[:int(min(want, len(y) / SR) * FPS)]; bpm, off = tempo(once, near)
    if bpm < 100: bpm *= 2
    bpm, off = straighten(once, bpm, off, len(once) / FPS); gap = 0
    if l is not None:
        # the loop is a whole number of beats long: its end is moved by a hair where the track's own numbers are a little off
        n = (z - l) * bpm / 60; r = round(n); gap = (r - n) * 60 / bpm
        if abs(gap) < 0.075:
            z = l + r * 60 / bpm; cut = lambda p, q: x[int(round(p * SR)):min(len(x), int(round(q * SR)))]; pad = np.zeros(max(0, int(round(z * SR)) - len(x)), np.float32); y = np.concatenate([cut(a, z), pad])
            while len(y) / SR < LEAST + 40: y = np.concatenate([y, cut(l, z), pad])
            S = spec(y); B = flux(S); e = 1.1 * B[0] + B[1] + 0.9 * B[2] + 0.6 * B[3]
        else: want = min(want, z - a - 0.4)               # the loop comes in off the beat: the last note is before it
    beat = 60 / bpm; T = len(y) / SR
    # it ends on the first beat of a bar, after all of it was heard
    div, step, down, _ = chart(S, B, e, bpm, off, min(T, 40.0)); b0 = off + down * beat; k = int(np.ceil((want - b0) / (4 * beat) - 0.05)); stop = b0 + k * 4 * beat
    while stop + FADE > T + 0.01: stop -= 4 * beat
    div, step, down, c = chart(S, B, e, bpm, off, stop + 1.0 + step * 0.4); last = int(round((stop - off) / step)); c = [ending(q, last, step) for q in c]
    return dict(e=e, S=S, bpm=bpm, off=off, div=div, step=step, down=down, charts=c, stop=stop, end=stop + FADE, start=a, loop=None if l is None or stop + FADE <= z - a + 0.01 else (l, z), gap=gap, T=len(x) / SR)

def work(a):
    r = build(*a); id = a[1]; name, game, of, kind, *by = SONGS[id]; dr = [v for v in drift(r['e'][:int(r['stop'] * FPS)], r['bpm'], r['off']) if v is not None]; e, off, step = r['e'], r['off'], r['step']
    said = ' | '.join(f"{len(q)} {len(q) / (r['stop'] - off):.1f}/s hold{sum(h > 0 for *_, h in q)} beat{np.mean([k % r['div'] == 0 for k, _, _ in q]):.2f} x{at(e, np.array(sorted({k for k, _, _ in q})) * step + off).mean() / e.mean():.1f}" for q in r['charts'])
    line = f"{id:32s} {r['bpm']:7.2f} /{r['div']} file {r['T']:4.0f} from {r['start']:3.0f} stop {r['stop']:4.0f} loop {'-' if not r['loop'] else '%.2f-%.2f' % r['loop']} gap {r['gap'] * 1000:+.0f}ms drift {max(map(abs, dr))} | {said}"
    row = {'name': name, 'game': game, 'of': of, 'kind': kind, **({'by': by[0]} if by else {}), 'bpm': round(r['bpm'], 3), 'off': round(off + EARLY, 4), 'div': r['div'], 'bar': r['down'], 'end': round(r['end'], 2), **({'from': r['start']} if r['start'] else {}), **({'loop': [round(v, 4) for v in r['loop']]} if r['loop'] else {}), 'charts': [pack(q) for q in r['charts']]}
    return line, row

def ending(notes, last, step):
    """The last beat of all is a stroke of both hands, with a breath before it."""
    q = [[k, l, min(h, max(0, last - 2 - k))] for k, l, h in notes if k < last - 1]
    for n in q:
        if n[2] * step < 0.3: n[2] = 0
    return q + [[last, 1, 0], [last, 2, 0]]

if __name__ == '__main__':
    import concurrent.futures as cf
    d = sys.argv[1]; one = [a for a in sys.argv[2:] if not a.startswith('--')]; here = os.path.dirname(os.path.abspath(__file__)); file = os.path.join(here, '../client/src/data/rhythm.json'); done = json.load(open(file)) if one and os.path.exists(file) else {}
    ids = [f for f in SONGS if not one or f in one]
    with cf.ProcessPoolExecutor(4) as pool:
        for id, (line, row) in zip(ids, pool.map(work, [(d, f) for f in ids])): print(line, flush=True); done[id] = row
    json.dump({k: done[k] for k in SONGS if k in done}, open(file, 'w'), ensure_ascii=False, separators=(',', ':')); print(os.path.getsize(file), 'bytes', len(done), 'songs')
