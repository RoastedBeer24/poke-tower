# 스프라이트 제작 기준과 프롬프트

오너 결정: 모든 오리지널 스프라이트는 기원단 단원(`giwon_m/f`)의 느낌을 기준으로 한다.
오너가 GPT로 만들고, Claude는 그리지 않는다(변환·배경 제거·연결만).

## 기준
- 필드: HGSS 풍 2등신 도트, 1px 어두운 외곽선, 약 16색. 방향마다 한 장씩, 3프레임(서기 / 걸음 / 반대 걸음), 순수 검정 배경.
  게임에서는 128px 칸(`npcs.py` `PIXEL_RES`)으로 줄여 32x32 자리에 그린다.
- 배틀: 블랙·화이트 / PokéRogue 트레이너 풍 전신 도트, 약 24색, 1px 외곽선, #00FF00 배경. 게임에서는 높이 200px.
- 모든 요청에 같은 해부 규칙: 팔 둘·다리 둘, 반대쪽 팔다리가 함께, 걸음 프레임끼리는 서로 반대.
- 옆모습: 가까운 팔만 보이고 먼 팔은 몸 뒤.
- 한 번에 한 방향만. 틀린 칸은 수정 프롬프트로 그 칸만 다시.

## 수정 프롬프트
```
Keep the other frames exactly as they are. Redraw ONLY frame N: it must be the mirror opposite of the other step — the other leg forward and the other arm forward. Exactly two arms and two legs, no duplicated limbs. Same size, same position, same colours, same background.
```
옆모습에서 팔이 겹치면 `In side view the far arm is hidden behind the body.` 를 덧붙인다.

프롬프트 본문은 각 인물 작업 때 대화로 전달하고, 받은 파일 이름은 아래를 따른다.
- 기원단 단원: `tools/town/npc_src/giwon_<m|f>_<down|left|right|up|battle>.webp`
- 주인공: `tools/town/hero_src/<m|f>_<walk|run>_<down|left|right|up>.png`, `<m|f>_battle.png`, `<m|f>_throw.png`
