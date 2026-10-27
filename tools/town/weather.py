"""Field weather sprites from pokeemerald (graphics/weather) for the town engine: client/public/town/weather/<kind>.png.

rain: 16x32 frames (a falling drop, then its splash), snow: the two flakes (8x8), fog: the 64x64 horizontal fog tile,
sand: the 64x64 sandstorm tile (the top of sandstorm.png). Rain, snow and fog use the weather palette (fog.pal), the
sandstorm its own; colour 0 is clear. Town.tsx draws them over the map the way field_weather_effect.c does.
Run: python3 tools/town/weather.py"""
import os
from PIL import Image
from render import fetch

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'town', 'weather')


def pal(path):
    lines = open(fetch(path)).read().split('\n')
    return [tuple(map(int, l.split())) for l in lines[3:3 + int(lines[2])]]


def rgba(path, colours=None):
    im = Image.open(fetch(path))
    colours = colours or [tuple(im.getpalette()[i * 3:i * 3 + 3]) for i in range(16)]
    out = Image.new('RGBA', im.size)
    src, dst = im.load(), out.load()
    for y in range(im.height):
        for x in range(im.width):
            if src[x, y]:
                dst[x, y] = colours[src[x, y]] + (255,)
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    fog = pal('graphics/weather/fog.pal')
    rgba('graphics/weather/rain.png', fog).save(os.path.join(OUT, 'rain.png'))
    snow = Image.new('RGBA', (16, 8))
    snow.paste(rgba('graphics/weather/snow0.png', fog), (0, 0))
    snow.paste(rgba('graphics/weather/snow1.png', fog), (8, 0))
    snow.save(os.path.join(OUT, 'snow.png'))
    rgba('graphics/weather/fog_horizontal.png', fog).save(os.path.join(OUT, 'fog.png'))
    rgba('graphics/weather/sandstorm.png').crop((0, 0, 64, 64)).save(os.path.join(OUT, 'sand.png'))
    print('weather sprites ->', OUT)


if __name__ == '__main__':
    main()
