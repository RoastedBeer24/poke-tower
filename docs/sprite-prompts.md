# 스프라이트 제작 프롬프트 (기준: 기원단 단원)

모든 새 스프라이트는 기원단 단원(`giwon_m/f`)의 느낌을 기준으로 한다.
- 필드: HGSS풍 SD(머리 = 키의 1/3) 픽셀아트. 방향마다 3프레임(서기, 걸음, 반대 걸음).
- 배틀: 전신 픽셀아트(PokéRogue / BW 트레이너 느낌).
- 오너가 GPT로 만들고, Claude는 그리지 않는다. Claude는 처리(배경 제거, 축소, 시트 조립)만 한다.
- 처리: `tools/town/npcs.py`(`PIXEL`)에서 필드는 128px 칸, 배틀은 200px 높이.

요청 방법:
- 프롬프트 하나 = [인물 블록] + [동작 블록]. 한 번에 한 장씩 요청한다.
- 첫 요청에는 인물 원화와 스타일 참고 그림(기원단 단원 스프라이트)을 붙인다.
- 그다음부터는 같은 대화에서, 앞서 받은 결과를 함께 붙여 옷과 색이 흔들리지 않게 한다.

---

## 인물 블록: 주인공 남 (hero_m)

```
CHARACTER (copy the attached character illustration exactly): a teenage boy trainer. Short messy black hair, brown eyes, a confident small smile. Navy-blue baseball cap with a small gold bird emblem on the front. Navy-blue track jacket worn open, with a thin white stripe down each sleeve and a small gold line on the chest pocket; sleeves pushed up a little. White collared shirt underneath, a loose red necktie. A black crossbody strap from his right shoulder down to a small black pouch on his left hip; a red knotted charm with a small green jade ring hangs from the strap on his chest. Black sleeves on the forearms, white fingerless gloves with red cuffs. Charcoal-black trousers, slightly rolled at the ankles. White sneakers with red details.
VIEW NOTES: from the front the cap emblem, tie and charm are visible; from behind only the back of the cap (with its strap), the jacket and the strap crossing the back are visible.
```

## 인물 블록: 주인공 여 (hero_f)

```
CHARACTER (copy the attached character illustration exactly): a teenage girl trainer. Short dark-brown bob haircut, brown eyes, a bright grin. A light-grey bucket hat with a wide soft brim and a small gold duck emblem on its side. A small gold hairpin on her left side of the head. White long-sleeved blouse with a black high collar underneath and a red ribbon bow at the neck; a cream knitted sweater vest over it. A gold shield badge on her left sleeve. Black arm warmers on the forearms, white fingerless gloves. A black backpack worn on both shoulders, with a red knotted tassel charm hanging from its lower side. Navy pleated skirt with a thin red stripe near the hem, black tights, white sneakers.
VIEW NOTES: her left side = the RIGHT side of the image when she faces the viewer. From the front, the hairpin, the hat emblem and the shoulder badge are on the RIGHT side of the image. From behind, the backpack covers most of her back and the red tassel hangs from the backpack's lower edge.
```

---

## 동작 블록 — 필드 (8장: 걷기 4방향 + 달리기 4방향)

공통 머리말 (모든 필드 동작 블록 앞에 붙는다):
```
STYLE: pixel art overworld sprite in the style of Pokémon HeartGold/SoulSilver and the attached reference sprite: chibi proportions (head about one third of total height), the slightly top-down HGSS overworld view, crisp pixels, about 16-24 colours, 1px dark outline, no anti-aliasing, no blur, no gradients.
LAYOUT: exactly 3 frames in one horizontal row, each in an equal square cell. The character is the same size in every cell, centred, feet on the same baseline. Pure solid #00FF00 green background. No grid lines, no text, no shadow, no floor.
ANATOMY RULES: in every frame exactly two arms and two legs, each arm attached to its own shoulder, each leg to its own hip. No extra, duplicated, merged or missing limbs. The opposite arm and leg move together. Frames 2 and 3 never show the same leg forward. Head, hair, hat, clothes and colours are identical in all three frames; only the arms and legs change.
```

### 걷기 — 아래 (`<id>_down`)
```
DIRECTION: facing the viewer, walking down toward the viewer.
Frame 1 – standing: feet together, both arms relaxed at the sides, hands empty.
Frame 2 – step: the leg on the LEFT side of the image steps toward the viewer (its foot lower in the image), the other leg straight behind. The arm on the RIGHT side of the image swings slightly forward, the arm on the LEFT side slightly back.
Frame 3 – the exact opposite of frame 2: the leg on the RIGHT side of the image steps toward the viewer, the arm on the LEFT side of the image swings slightly forward.
```

### 걷기 — 위 (`<id>_up`)
```
DIRECTION: back view, walking up away from the viewer. No face visible.
Frame 1 – standing: feet together, arms relaxed at the sides.
Frame 2 – step: the leg on the LEFT side of the image steps away (its foot slightly higher in the image), the other leg behind with the heel lifted. The arm on the RIGHT side of the image swings slightly forward, the arm on the LEFT side slightly back.
Frame 3 – the exact opposite of frame 2.
```

### 걷기 — 왼쪽 (`<id>_left`)
```
DIRECTION: side profile facing LEFT, walking toward the left edge of the image. The nose and the front of the body point left.
SIDE-VIEW RULE: only the NEAR arm is fully visible; the FAR arm is behind the body, at most its hand peeks out. Never two arms on the same side of the body. The far leg is partly hidden behind the near leg.
Frame 1 – standing: legs together, near arm hanging straight down.
Frame 2 – step: NEAR leg forward (to the left), far leg back; near arm swings BACK, the far arm's hand peeks out in front of the body.
Frame 3 – step: FAR leg forward (to the left), near leg back; near arm swings FORWARD, far arm hidden.
```

### 걷기 — 오른쪽 (`<id>_right`)
```
DIRECTION: side profile facing RIGHT, walking toward the right edge of the image. The nose and the front of the body point right.
SIDE-VIEW RULE: only the NEAR arm is fully visible; the FAR arm is behind the body, at most its hand peeks out. Never two arms on the same side of the body. The far leg is partly hidden behind the near leg.
Frame 1 – standing: legs together, near arm hanging straight down.
Frame 2 – step: NEAR leg forward (to the right), far leg back; near arm swings BACK, the far arm's hand peeks out in front of the body.
Frame 3 – step: FAR leg forward (to the right), near leg back; near arm swings FORWARD, far arm hidden.
```

### 달리기 공통 (달리기 4방향 블록 앞에 이것도 붙인다)
```
RUNNING, not walking: the body leans slightly forward, elbows bent at about 90 degrees and pumping, knees bend more, long strides, the back foot kicks up behind. The hat stays on.
```

### 달리기 — 아래 (`<id>_run_down`)
```
DIRECTION: facing the viewer, running down toward the viewer.
Frame 1 – stride: the leg on the LEFT side of the image reaches toward the viewer with its foot on the ground, the other knee bent with that foot kicked up behind; the arm on the RIGHT side of the image pumped forward, the arm on the LEFT side pulled back.
Frame 2 – passing pose: one foot on the ground under the body, the other knee lifted; both arms bent close to the body.
Frame 3 – the exact opposite of frame 1: the leg on the RIGHT side of the image forward, the arm on the LEFT side of the image pumped forward.
```

### 달리기 — 위 (`<id>_run_up`)
```
DIRECTION: back view, running up away from the viewer. No face visible.
Frame 1 – stride: the leg on the LEFT side of the image reaches away with its foot on the ground, the other foot kicked up behind (the sole visible); the arm on the RIGHT side of the image pumped forward, the arm on the LEFT side pulled back.
Frame 2 – passing pose: one foot on the ground under the body, the other knee lifted; both arms bent close to the body.
Frame 3 – the exact opposite of frame 1.
```

### 달리기 — 왼쪽 (`<id>_run_left`)
```
DIRECTION: side profile facing LEFT, running toward the left edge of the image, leaning forward.
SIDE-VIEW RULE: only the NEAR arm is fully visible; the FAR arm is behind the body, at most its fist peeks out. Never two arms on the same side of the body.
Frame 1 – stride: NEAR leg reaching forward (to the left) with its foot on the ground, far leg kicked up behind; near arm bent and pulled BACK, the far arm's fist peeks out in front.
Frame 2 – passing pose: the near foot on the ground under the body, the far knee lifted in front; near arm bent at the side.
Frame 3 – stride: FAR leg reaching forward, near leg kicked up behind; near arm bent and pumped FORWARD, far arm hidden.
```

### 달리기 — 오른쪽 (`<id>_run_right`)
```
DIRECTION: side profile facing RIGHT, running toward the right edge of the image, leaning forward.
SIDE-VIEW RULE: only the NEAR arm is fully visible; the FAR arm is behind the body, at most its fist peeks out. Never two arms on the same side of the body.
Frame 1 – stride: NEAR leg reaching forward (to the right) with its foot on the ground, far leg kicked up behind; near arm bent and pulled BACK, the far arm's fist peeks out in front.
Frame 2 – passing pose: the near foot on the ground under the body, the far knee lifted in front; near arm bent at the side.
Frame 3 – stride: FAR leg reaching forward, near leg kicked up behind; near arm bent and pumped FORWARD, far arm hidden.
```

---

## 동작 블록 — 배틀 (2장)

### 정면 (`<id>_front`): 대기 2프레임
```
Pixel art battle sprite of one trainer, in the style of Pokémon Black/White and PokéRogue trainer sprites and the attached reference battle sprite.
FULL BODY from the top of the hat down to the shoes, standing on both feet, body turned slightly (3/4) toward the viewer, confident.
Exactly 2 frames side by side in one row, equal cells; the character is the same size and the feet stand on the same line in both.
Frame 1 – ready: the throwing hand (the character's right hand, on the LEFT side of the image) holds a red-and-white Poké Ball at chest height; the other arm relaxed.
Frame 2 – identical body and legs, but the free hand now touches the brim of the hat.
ANATOMY: exactly two arms and two legs, five fingers per hand, no duplicated limbs. Everything except that one arm is identical in both frames.
STYLE: about 200 pixels tall, crisp pixel art, about 32 colours, 1px dark outline, no anti-aliasing, no blur.
BACKGROUND: plain solid #00FF00 green, no shadow, no ground, no text.
```

### 뒷모습 볼 던지기 (`<id>_throw`): 5프레임, 원작의 배틀 시작 투구
```
Pixel art battle BACK sprite: the player trainer seen from behind, throwing a Poké Ball at the start of a battle, like the player's back-sprite throw animation in Pokémon HeartGold/SoulSilver and Black/White. Same character and pixel style as the attached references.
VIEW: from behind and slightly to the left (over-the-shoulder back view); the trainer faces up-right into the screen toward the opponent. No face visible (at most the edge of one cheek). Large in frame: from the top of the hat down to the hips; the bottom edge of every frame cuts the figure at the hips at the SAME height.
Exactly 5 frames side by side in one row, equal cells. The head, hat, hair and torso stay in the same place in all frames; only the throwing arm (the RIGHT arm, on the RIGHT side of the image) and a slight body twist change.
Frame 1 – ready: standing, the right hand holds a red-and-white Poké Ball low at the side.
Frame 2 – wind-up: the right arm drawn back and up beside the head, elbow bent, ball in hand; the shoulders turn slightly back.
Frame 3 – release: the right arm swings forward over the shoulder toward the upper right, the ball just leaving the open hand.
Frame 4 – follow-through: the right arm fully stretched toward the upper right, hand open and EMPTY (the ball is gone, not drawn).
Frame 5 – recover: the arm coming down in front of the body, hand empty, the body turning back toward frame 1.
The Poké Ball is the same small size in frames 1-3 and does not appear in frames 4-5. The left arm stays relaxed at the side and is mostly hidden by the body.
ANATOMY: exactly two arms in every frame, five fingers per visible hand, no duplicated arms.
STYLE: crisp pixel art, about 32 colours, 1px dark outline, no anti-aliasing, no blur.
BACKGROUND: plain solid #00FF00 green, no shadow, no text.
```

---

## 수정 프롬프트 (틀린 칸만)
```
Keep the other frames exactly as they are. Redraw ONLY frame N: <what is wrong and what it must be>. Exactly two arms and two legs, no duplicated limbs. Same size, same position, same colours, same background.
```
옆모습에서 팔이 두 개 붙어 나오면 끝에 이 문장을 덧붙인다: `In side view the far arm is hidden behind the body.`

## 파일 이름 (`tools/town/npc_src/` 또는 받은 zip 그대로)
- 필드:
  - 걷기: `<id>_down`, `<id>_left`, `<id>_right`, `<id>_up`
  - 달리기: `<id>_run_down`, `<id>_run_left`, `<id>_run_right`, `<id>_run_up`
- 배틀: `<id>_front`(2프레임), `<id>_throw`(5프레임). 인물은 `<id>_battle`(1프레임).
