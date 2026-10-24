# 포켓몬 타워

원작과 같은 턴제 배틀로 10스테이지, 200층의 탑을 오르는 로그라이크 포켓몬 팬게임입니다. 비공식 팬게임이며, 포켓몬스터와 관련 명칭, 그래픽의 권리는 Nintendo, Creatures, GAME FREAK에 있습니다.

## 폴더 구성

| 폴더 | 내용 |
| --- | --- |
| `client/` | 게임 본체 (React + TypeScript + Vite). 전투는 포켓몬 쇼다운 시뮬레이터(`@pkmn/sim`)를 사용 |
| `server/` | Cloudflare Worker: 회원가입·로그인, 세이브 저장(D1), 멀티플레이 방(Durable Objects), 게임 파일 제공 |
| `desktop/` | Electron PC 앱 (자동 업데이트) |
| `tools/` | 게임 데이터 생성 스크립트 (PokeAPI CSV, 포켓로그 밸런스 데이터) |
| `.github/workflows/` | 자동 배포(서버)와 PC 앱 빌드 |

## 처음 한 번만 하는 설정

1. **GitHub 저장소**에 이 코드를 올립니다.
2. **Cloudflare 계정**을 만듭니다 (무료).
3. Cloudflare 대시보드 → My Profile → API Tokens → **Create Token** → "Edit Cloudflare Workers" 템플릿으로 토큰을 만들고, 권한에 **D1 Edit**을 추가합니다.
4. GitHub 저장소 → Settings → Secrets and variables → Actions 에서
   - Secret `CLOUDFLARE_API_TOKEN` = 3번에서 만든 토큰
   - Secret `CLOUDFLARE_ACCOUNT_ID` = Cloudflare 대시보드 오른쪽에 보이는 Account ID
5. `main` 브랜치에 올리면 **Deploy** 작업이 자동으로 실행되어 데이터베이스를 만들고 게임을 배포합니다. 주소는 `https://poke-tower.<계정이름>.workers.dev` 형태입니다.
6. PC 앱을 배포하려면 저장소 Variables에 `GAME_URL` = 5번의 주소를 넣고, `v0.1.0` 같은 태그를 올립니다. Windows, macOS, Linux 설치 파일이 GitHub Releases에 올라가고, 설치된 앱은 새 릴리스가 나오면 스스로 업데이트됩니다.

## 내 컴퓨터에서 실행

```bash
# 게임만 (오프라인 모드로 플레이)
cd client && npm install && npm run dev

# 서버까지 (회원가입, 클라우드 세이브, 멀티플레이)
cd client && npm run build
cd ../server && npm install && npm run db:migrate:local && npm run dev   # http://127.0.0.1:8787
```

## 테스트

```bash
cd client && npx vitest run
```

전투 엔진, 9개 지방 전체를 AI로 끝까지 오르는 시뮬레이션, 데이터 검증, 협동 더블배틀, 대전 매칭과 토너먼트를 검사합니다.

## 게임 데이터 다시 만들기

```bash
node tools/extract-pokerogue.mjs <pokerogue 폴더> tools/.cache/pokerogue.json
node tools/build-data.mjs
```

포켓몬, 기술, 특성, 도구의 한국어 이름과 지역도감, 경험치 곡선은 [PokeAPI](https://github.com/PokeAPI/pokeapi) 데이터에서, 스타팅 코스트와 바이옴별 출현 포켓몬은 [PokeRogue](https://github.com/pagefaultgames/pokerogue) 밸런스 데이터에서 가져옵니다. 스프라이트와 울음소리는 PokeAPI 저장소에서 불러옵니다.
