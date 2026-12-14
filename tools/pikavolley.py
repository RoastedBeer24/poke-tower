"""피카츄 배구 assets: the original game's sprite sheet and sounds (Sachi Soft's Pikachu Volleyball, 1997, as extracted by
gorisanson/pikachu-volleyball) -> client/public/pikavolley. Sounds become small mono .mp3s in sfx/ (ffmpeg), read by ui/fxKit's makeFxKit."""
import os, shutil, subprocess, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, 'town', 'cache', 'pv')
OUT = os.path.join(HERE, '..', 'client', 'public', 'pikavolley')
RAW = 'https://raw.githubusercontent.com/gorisanson/pikachu-volleyball/main/src/resources/assets/'
FILES = {'images/sprite_sheet.png': 'sheet.png', 'images/sprite_sheet.json': 'sheet.json', 'sounds/bgm.mp3': 'bgm.mp3',
         'sounds/WAVE140_1.wav': 'pipikachu.wav', 'sounds/WAVE141_1.wav': 'pika.wav', 'sounds/WAVE142_1.wav': 'chu.wav',
         'sounds/WAVE143_1.wav': 'pi.wav', 'sounds/WAVE144_1.wav': 'pikachu.wav', 'sounds/WAVE145_1.wav': 'powerhit.wav',
         'sounds/WAVE146_1.wav': 'ground.wav'}
os.makedirs(CACHE, exist_ok=True); os.makedirs(os.path.join(OUT, 'sfx'), exist_ok=True)
for src, name in FILES.items():
    c = os.path.join(CACHE, name)
    if not os.path.exists(c):
        with urllib.request.urlopen(RAW + src, timeout=60) as r: open(c, 'wb').write(r.read())
    if name.endswith('.wav') and shutil.which('ffmpeg'):
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', c, '-ac', '1', '-b:a', '64k', os.path.join(OUT, 'sfx', name[:-4] + '.mp3')], check=True)
    else:
        shutil.copy(c, os.path.join(OUT, name))
print(sorted(os.listdir(OUT)))
