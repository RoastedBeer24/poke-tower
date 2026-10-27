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
    # 아스달 story cast: HGSS characters (field sprites from hgss.py CAST, battle sprites in maps/*.py)
    'jasmine': '011300',     # 규리 (돌담, 청동시 바위 체육관)
    'morty': '014800',       # 유빈 (나루, 곰나루 물 체육관)
    'clair': '002800',       # 이향 (하람, 해송시 비행 체육관)
    'chuck': '017100',       # 사도 (단야, 무학사 격투 체육관)
    'lyra': '000200',        # 금선 (라이벌 하늬)
    'archer': '014100',      # 아폴로 (기원단 간부 아누)
    'ariana': '014200',      # 아테나 (기원단 간부 이슈타르)
    'rocket_m': '064000',    # 로켓단 조무래기 (기원단원)
    'rocket_f': '064100',
    'oak': '013700',         # 오박사 (단목 박사)
    'blaine': '005900',      # 강연 (불미, 가마골 불꽃 체육관)
    'pryce': '003200',       # 류옹 (서리, 미추홀 얼음 체육관)
    'giovanni': '014000',    # 비주기 (기원단 두목 마르두크)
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
