# 오토배틀이 공용 전투 코어(`client/src/game/games/front`)에 바라는 것

오토배틀 리메이크는 코어를 고치지 않고 그 위에서 돈다 (`client/src/game/games/auto/arena.ts`가 유일한 이음매).
아래는 코어에 없어서 오토배틀 쪽에서 돌려 막은 것들이다. 코어에 생기면 돌려 막은 코드를 걷어낸다.

| # | 필요한 것 | 지금 돌려 막은 방법 | 코어에 생기면 |
|---|---|---|---|
| 1 | ~~명단이 더 커야 함.~~ **풀림** (코어 127행, 타입마다 5~20종). | 그대로 둔 안전 장치: 타입 유대의 단계는 그 판의 풀에 맞춘다 (`roster.ts` `stepsFor`: 그 타입이 풀에 7종 이상이면 3 · 6, 4~6종이면 2 · 4). 풀은 54종(`POOL_MAX`), 한 판에 아홉 타입(`typesInPlay`). 지금은 풀에 5~6종뿐인 타입(땅 · 바위 5종)이 2 · 4로 내려간다. | 땅 · 바위가 7종 이상이 되면 모든 타입이 3 · 6이 된다 (코드 변경 없음). |
| 2 | **표식을 가진 포켓몬.** 변신(메타몽)은 아직 명단에 없다. | 둘 이상 있는 표식만 판에 나온다 (`bonds.ts` `LIVE_MARKS`: 지금은 줍기 · 행운 · 끈기 · 외톨이). 나머지는 `roster.ts` `MARKS`에 이름만 올려 두었다 (26행 가운데 13행이 명단에 있음). | 명단에 행이 생기면 자동으로 켜진다. |
| 3 | **시간 제한 / 끝나지 않는 전투의 끝.** 코어의 전투는 스스로 끝나는 시간이 없다. | `arena.ts`가 라운드 제한 시간이 되면 멈추고, 길에 남은 적을 통과로 센다. | `BattleCfg.maxT` 같은 것이 생기면 그것을 쓴다. |
| 4 | **쓰러진 포켓몬이 스스로 돌아오는 규칙.** (물 유대 둘째 단계, 끈기, 기력의덩어리) | 매 스텝 `arena.ts`가 `bench[i].state === 'ready'`인 것을 제자리에 `place` 한다. 그러려고 `cost0` 99, `costRate` 99, `rules.redeploy` 0.15로 연다. | `Member.k.revive`(횟수) 같은 것이 생기면 그것을 쓴다. |
| 5 | **전투 전체에 걸리는 장치.** (얼음 유대의 찬바람, 땅 유대의 지진 같은 주기적인 필드 효과) | 만들지 않았다. 유대의 둘째 단계를 전부 포켓몬 하나하나의 수치(`Member.k`)로 풀었다. | 생기면 얼음 · 땅 · 전기의 둘째 단계를 장치로 바꿀 수 있다. |
| 6 | **`kill` 이벤트에 「기술로 쓰러뜨렸는가 · 급소였는가 · 느려져 있었는가 · 상태 이상이었는가」.** 축적 규칙이 이것을 센다. | `arena.ts`가 `spawn` 때 적 객체를 잡아 두고, `hit`의 `crit`을 적마다 기억했다가 `kill` 때 읽는다. | 이벤트에 실리면 그 장부를 지운다. |
| 7 | **`Member.k`로 특수 방어(`res`)를 올리기.** | 돌격조끼를 「받는 피해 감소(`dr`)」로 바꿨다. | `res`가 읽히면 원래 설명(특수방어)으로 돌린다. |
| 8 | **화면(FrontScene)과 장소 그림.** (해결) `ui/components/front/scene.ts`의 `FrontScene`이 생겼다. | `ui/components/auto/Field.tsx`가 그것을 쓴다: 전투는 `Live.b`를, 준비 화면은 한 번도 진행시키지 않는 전투(`arena.ts` `still`)를 보여 준다. 승급 별 · 도구 점 · 적이 오는 방향 · 구매/승급 반짝임만 장면 위 얇은 캔버스에 따로 그린다. 필드 4곳의 칸과 그림은 `tools/autoplaces/maps.mjs` → `sh tools/autoplaces/all.sh` (타워 디펜스의 `tools/tdplaces/build.mjs`를 이 폴더의 maps.mjs로 돌려 `public/front/auto`에 쓴다). | 바라는 것 둘: ① `build.mjs`가 `draw(map)`을 내보내면 복사해서 돌릴 필요가 없다. ② `FrontScene`이 준비 화면용으로 `b.t`가 멈춘 전투의 대기 동작도 움직여 주면 `still`의 시계를 밖에서 돌리지 않아도 된다 (지금은 Field.tsx가 `calm.t`를 직접 올린다). |
| 9 | **우두머리의 세기를 라운드에 맞추기.** | `Wave.x.hp` / `x.atk`로 라운드마다 따로 곱한다 (`waves.ts` `BOSS_HP` / `BOSS_ATK`). | 지금 방법으로 충분. |

오토배틀이 코어에서 쓰는 것: `newBattle` (`units`, `auto`, `cost0`, `costRate`, `limit`, `lives`, `foe`, `rules.redeploy`, `minion`), `step`, `place`,
`reachCells`, `unitStats`, `knobs`, `cellAt`, `routeCells`, `mapProblem`, `mapW` / `mapH`, `MON_LIST` / `MONS`, `SUBS`, `POS` / `POS_KO`, `FOE_LIST` / `FOES`, `MAPS.meadow`,
`skillOf` / `skillText` / `skillName`, `TALENTS` / `talentName`, 이벤트 `spawn hit kill leak skill block hurt heal retreat`.
이 이름들이 바뀌면 `arena.ts` / `effects.ts` / `roster.ts`만 고치면 된다.

## 명단 · 적이 바뀔 때 오토배틀 쪽에서 볼 것

- 등급(1~6)은 종족값 합 순위로 나눈다 (`roster.ts` `GRADE_SHARE`). 행이 늘면 등급이 조금씩 밀릴 수 있다. 손으로 고정할 것은 `GRADE_FIX`.
- 적은 코어의 `FOES`에서 판마다 뽑는다 (`waves.ts` `drawFoes`). 테스트가 특정 적 이름을 쓰는 곳은 한 군데(`tests/autobattle.test.ts`, 단단한 적 `aron`)뿐이다.
- 지나가는 깜까미(`Wave.x.bonus`)는 오토배틀의 물결에 넣지 않았다. `arena.ts`는 시간이 다 됐을 때 `bonus` 적을 통과로 세지 않는다.
- 악 타입은 명단 9행 가운데 8행이 길 위에 서는 포켓몬이다. 악 전문 작전이 봇 기준으로 약하게 나오는 까닭이다 (`docs/auto-balance.md`).

