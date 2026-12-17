# 버거 타이쿤 (Burger Tycoon)

중학교 1학년 수학 복습용 햄버거 가게 경영 시뮬레이션 웹앱. 지금은 **혼자 플레이하는 시제품** 단계다 (진행은 [docs/기획서.md](docs/기획서.md) 진행 순서).

## 명령
```bash
npm run dev       # 시제품 (http://localhost:5173). 개발 중에만: ?fast 영업 10배 빠름, ?day=N 그 날 아침으로 바로 가기(기록 덮음), ?new 처음부터 → docs/시험플레이.md
npm run check     # 타입 검사 + 자기 점검 (엔진 행동 기록 재계산, 수학 문제 정답 채점)
npm run balance   # 밸런스 시뮬레이션 (약 25초)
```
- **배포**: main에 push하면 GitHub Actions(`.github/workflows/pages.yml`)가 점검 후 GitHub Pages에 올린다 → https://kimminjae13579-netizen.github.io/burger_tycoon/ . 하위 폴더 주소라서 그림은 `/art/…`로 쓰지 말고 `ART`(src/art.tsx) 또는 CSS `url(/art/…)`(Vite가 고쳐 줌)로 쓴다.

## 구조
- `src/engine/`: 하루 계산 (`day.ts` — 1분씩 진행, 학생 행동 기록으로 같은 결과를 다시 계산), 모든 수치는 `config.ts` 한 곳
- `src/math.ts`: 영업 계획서 문제·채점·힌트 (정답은 저장하지 않고 계획서로 다시 만듦)
- `src/main.tsx` 화면 흐름 · `plan.tsx` 영업 준비 · `mathSheet.tsx` 영업 계획서 · `play.tsx` 영업 3분 · `report.tsx` 보고서
- `src/save.ts`: 브라우저 안 저장. **키 이름(`burger_tycoon_save_v1`)을 바꾸면 기록이 사라진다.** 모양은 docs/DB구조.md 와 같게

## 일하는 방식
- 사용자는 개발 전문가가 아닌 수학 교사다. **모든 답변은 한국어로, 쉬운 말로** 쓴다. 결정할 일은 선택지와 추천안을 함께 보여 준다.
- 기획은 [docs/기획서.md](docs/기획서.md)가 기준이다. 선생님이 처음 보낸 내용은 [docs/요청서.md](docs/요청서.md)에 원문 그대로 있고, 고치지 않는다. 둘이 다르면 기획서가 우선한다.
- 결정이 바뀌면 기획서의 그 자리를 **고쳐 쓴다** (끝에 덧붙이지 않는다).
- 요청서의 항목이 빠지지 않았는지, 계획이 바뀔 때마다 기획서의 "요청서 반영표"로 확인한다.
- 큰 작업은 계획을 먼저 보여 주고 승인받은 뒤 진행한다.
- 측정하지 않은 수치는 "추정"이라고 밝힌다.
- 학생 개인 정보(실명·이메일)를 받지 않는다.
- 다른 게임의 캐릭터·그림·화면을 베끼지 않는다. 분위기 참고만 한다.
- git 커밋·push는 선생님이 요청했을 때만 한다. 원격 저장소: GitHub `kimminjae13579-netizen/burger_tycoon` (공개, 2026-12-17부터, origin).

## 기술 (확정)
TypeScript + React + Supabase + 무료 정적 호스팅. 경영 계산·문제 생성은 TypeScript 한 벌로 만들어 시제품(브라우저)과 학급판(서버)에서 같이 쓴다. 그림은 Canva·Figma로 만든 2D.
