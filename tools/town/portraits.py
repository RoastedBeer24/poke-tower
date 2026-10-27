"""Dialogue portraits for the town: Pokémon Masters EX bust icons (128x128) from the PoMaTools site's assets.
Writes client/public/portraits/npc/<name>.png. Which overworld sprite (or story character) gets which: ui/portraits.ts.
Run: python3 tools/town/portraits.py"""
import os
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'client', 'public', 'portraits', 'npc')
RAW = 'https://raw.githubusercontent.com/pomatools/pomatools.github.io/master/assets/img/trainer/{}_00_128.png'
# name -> PMEX character id (Korean class names from the site's ko.json)
WANT = {
    'lass': '007900',        # 짧은 치마
    'hiker': '008000',       # 등산가
    'black_belt': '007300',  # 태권왕
    'youngster': '007400',   # 반바지 꼬마
    'camper': '008600',      # 캠프보이
    'kid': '008100',         # 보육원아
    'scientist': '008400',   # 연구원
    'beauty': '007100',      # 아가씨
    'swimmer_f': '007500',   # 비키니 아가씨
    'swimmer_m': '007200',   # 수영팬티소년
    'ace_m': '006900',       # 엘리트 트레이너
    'grunt': '053800',       # 갤럭시단의 조무래기 (기원단원)
    'roark': '003800',       # 강석 (돌담)
    'marlon': '005200',      # 시즈 (나루)
    'winona': '004200',      # 은송 (하람, 해송시 비행 체육관)
    'maylene': '005000',     # 자두 (단야, 무학사 격투 체육관)
    'shelly': '022400',      # 이연 (기원단 간부 마고)
    'roxanne': '004400',     # 원규 (돌담, 청동시 바위 체육관)
    'wallace': '012700',     # 윤진 (나루, 곰나루 물 체육관)
    'brawly': '004300',      # 철구 (단야, 무학사 격투 체육관)
    'matt': '022300',        # 아강 (기원단 간부 아누)
    'may': '012600',         # 봄이 (라이벌 하늬)
}


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, cid in WANT.items():
        dst = os.path.join(OUT, name + '.png')
        if not os.path.exists(dst):
            urllib.request.urlretrieve(RAW.format(cid), dst)
        print(name, os.path.getsize(dst))


if __name__ == '__main__':
    main()
