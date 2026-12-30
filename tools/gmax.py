#!/usr/bin/env python3
"""거다이맥스 레이드 (client/src/game/raid/second.ts): the giants' pictures, PokeRogue's battle sprites (front, first frame; an animated one's atlas is read with its json), and the ordinary colours + shiny ones.
  python3 -I tools/gmax.py  ->  client/public/raid/gmax/<id>.png, <id>_s.png, client/src/data/raidgmax.json ([w, h] each)
And 플라엣테's 영원의 꽃 and whatever else tools/legend.py's lists lack is in legend.py `BOSS`."""
import concurrent.futures as cf, io, json, os, urllib.request
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = ROOT + '/client/public/raid/gmax'
RAW = ['https://raw.githubusercontent.com/pagefaultgames/pokerogue-assets/main/images/pokemon/', 'https://raw.githubusercontent.com/pagefaultgames/pokerogue-assets/beta/images/pokemon/', 'https://raw.githubusercontent.com/pagefaultgames/pokerogue/beta/public/images/pokemon/']
L = dict(venusaur='3-gigantamax', charizard='6-gigantamax', blastoise='9-gigantamax', butterfree='12-gigantamax', pikachu='25-gigantamax', meowth='52-gigantamax', machamp='68-gigantamax', gengar='94-gigantamax', kingler='99-gigantamax', lapras='131-gigantamax', eevee='133-gigantamax', snorlax='143-gigantamax', garbodor='569-gigantamax', melmetal='809-gigantamax',
    rillaboom='812-gigantamax', cinderace='815-gigantamax', inteleon='818-gigantamax', corviknight='823-gigantamax', orbeetle='826-gigantamax', drednaw='834-gigantamax', coalossal='839-gigantamax', flapple='841-gigantamax', appletun='842-gigantamax', sandaconda='844-gigantamax', toxtricity='849-gigantamax', centiskorch='851-gigantamax', hatterene='858-gigantamax', grimmsnarl='861-gigantamax',
    alcremie='869-gigantamax', copperajah='879-gigantamax', duraludon='884-gigantamax', urshifu='892-gigantamax-single', urshifurapidstrike='892-gigantamax-rapid')
def get(p):
    for r in RAW:
        try: return urllib.request.urlopen(r + p, timeout=30).read()
        except Exception as e: err = e
    raise err
def one(job):
    k, f, s = job; d = 'shiny/' if s else ''
    try: im = Image.open(io.BytesIO(get(d + f + '.png'))).convert('RGBA')
    except Exception as e: return k, s, None, str(e)
    try: at = json.loads(get(d + f + '.json'))
    except Exception: at = None
    if at:
        fr = at['textures'][0]['frames'] if 'textures' in at else at['frames']; fr = list(fr.values()) if isinstance(fr, dict) else sorted(fr, key=lambda q: q['filename']); q = fr[0]['frame']
        if not fr[0].get('rotated'): im = im.crop((q['x'], q['y'], q['x'] + q['w'], q['y'] + q['h']))
    im = im.crop(im.getbbox()); im.save(f'{OUT}/{k}{"_s" if s else ""}.png', optimize=True); return k, s, im.size, len(fr) if at else 0
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with cf.ThreadPoolExecutor(12) as p: res = list(p.map(one, [(k, f, s) for k, f in L.items() for s in (0, 1)]))
    json.dump({k: z for k, s, z, _ in sorted(res) if not s and z}, open(ROOT + '/client/src/data/raidgmax.json', 'w'), separators=(',', ':'))
    print([r for r in res if not r[2]], [(r[0], r[2], r[3]) for r in res if not r[1]])
