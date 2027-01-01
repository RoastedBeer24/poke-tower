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
    'jasmine': '011300',     # 규리 (세미라, 청동시티 바위 체육관)
    'morty': '014800',       # 유빈 (우트나, 물보라 물 체육관)
    'clair': '002800',       # 이향 (에타나, 해송시티 비행 체육관)
    'chuck': '017100',       # 사도 (엔키두, 천둥봉 격투 체육관)
    'lyra': '000200',        # 금선 (라이벌 리라)
    'archer': '014100',      # 아폴로
    'ariana': '014200',      # 아테나
    'rocket_m': '064000',    # 로켓단 조무래기
    'rocket_f': '064100',
    'oak': '013700',         # 오박사 (시더 박사)
    'blaine': '005900',      # 강연 (사르곤, 잿빛마을 불꽃 체육관)
    'pryce': '003200',       # 류옹 (아다파, 등대시티 얼음 체육관)
    'giovanni': '014000',    # 비주기
    'sabrina': '011400',     # 초련 (니사바, 에리두 에스퍼 체육관)
    'erika': '000800',       # 민화 (아루루, 니네베 풀 체육관)
    'proton': '014400',      # 랜스
    'petrel': '014300',      # 람다
    'will': '004700',        # 일목 (우제트 토트)
    'koga': '005400',        # 독수 (우제트 아누비스)
    'karen': '006200',       # 카렌 (우제트 세크메트)
    'lance': '011100',       # 목호 (우제트 라)
    'bruno': '005700',       # 시바 (사천왕 길가메시)
    'misty': '011000',       # 이슬 (사천왕 아르테미시아)
    'surge': '003500',       # 마티스 (사천왕 다리우스)
    'brock': '001500',       # 웅 (사천왕 쿠푸)
    'blue': '002100',        # 그린 (챔피언 니므롯)
    'n': '008900',           # N
    'cyrus': '019400',       # 태홍
    'red': '000000',         # 레드
    # 알로라 (카드 배틀 알로라팩)
    'ilima': '018200', 'lana': '016000', 'kiawe': '014900', 'mallow': '012400', 'sophocles': '003600', 'acerola': '000700', 'mina': '003400', 'olivia': '005100', 'hala': '016100', 'lusamine': '012000', 'gladion': '011900', 'nanu': '005600',
    # 가라르 (카드 배틀 가라르팩)
    'leon': '024700', 'raihan': '025700', 'piers': '025600', 'marnie': '024500', 'rose': '026200', 'oleana': '026300', 'sonia': '025900',
    # 히스이 (카드 배틀 히스이팩)
    'adaman': '028400', 'irida': '028500', 'rei': '029000', 'akari': '029100', 'volo': '029700',
    # 팔데아 (카드 배틀 팔데아팩)
    'larry': '030400', 'mela': '032000', 'ortega': '032900', 'hassel': '033500', 'iono': '029600',
    # 악의 조직 (카드 배틀 악의 조직팩)
    'maxie': '019200', 'archie': '019300', 'ghetsis': '019500', 'lysandre': '019600', 'guzma': '012500', 'colress': '019100', 'cassiopeia': '029300',
}
# no bust there: the head of PokeRogue's battle sprite, 32 x 32 from (x, y), four times as large
SPRITE = 'https://raw.githubusercontent.com/pagefaultgames/pokerogue-assets/beta/images/trainer/{}.png'
HEADS = {'geeta': (5, 0), 'katy': (4, 0)}  # 테사, 단풍


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, cid in WANT.items():
        dst = os.path.join(OUT, name + '.png')
        if not os.path.exists(dst):
            urllib.request.urlretrieve(RAW.format(cid), dst)
        print(name, os.path.getsize(dst))
    for name, (x, y) in HEADS.items():
        dst = os.path.join(OUT, name + '.png')
        if not os.path.exists(dst):
            from PIL import Image
            import io
            im = Image.open(io.BytesIO(urllib.request.urlopen(SPRITE.format(name)).read())).convert('RGBA')
            im.crop((x, y, x + 32, y + 32)).resize((128, 128), Image.NEAREST).save(dst)
        print(name, os.path.getsize(dst))


if __name__ == '__main__':
    main()
