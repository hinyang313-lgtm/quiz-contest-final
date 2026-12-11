# Playwright MCP 로 배포 앱을 시험한 기록 (2026-12-11)

공고 3.3절 4번이 요구하는 「Playwright MCP 로 배포 앱의 기능을 시험한」 증거다.
대상: https://quiz-contest-final-ashen.vercel.app (빌드 `6bb7325`)

`.yml` 은 Playwright MCP 의 `browser_snapshot` 이 남긴 접근성 스냅숏이고,
`.png` 는 `browser_take_screenshot` 이 남긴 화면이다.

| 파일 | 화면 | 확인한 것 |
|---|---|---|
| `01-home-logged-out.yml` | 첫 화면 (로그아웃) | `build-sha` = `6bb7325`, `submitter` = 「1957 양해인」, 대회 8개 전부 |
| `02-login.yml` | `/login` | `login-email`, `login-password`, `login-submit`, `login-github` 각 1개 |
| `03-after-login.yml` | 로그인 직후 | 채점용 응시자 계정으로 로그인됨 — 머리글 「응시자2 · 응시자」 |
| `04-contest-page.yml` | 대회 화면 | `contest-link`, `leaderboard-link`, `my-answers-link`. 이미 응시해서 `start-attempt` 는 없고 `continue-attempt` 만 있음 |
| `05-leaderboard.yml` / `.png` | 순위표 | `leaderboard-row` 2개, `rank`·`score`·`elapsed` 가 숫자만, 이메일 없음 |
| `06-home-contest-link-missing.yml` | 첫 화면 재확인 | **결함 발견** — 첫 화면 대회 목록의 링크 8개에 `data-testid="contest-link"` 가 없었다 (공고 2.6.1항·2.6.6항 위반). 이 스냅숏이 고치기 전 상태다 |

| `07-home-contest-link-fixed.yml` / `.png` | 첫 화면 (고친 뒤) | 빌드 `5f9762a` — `contest-link` 8개, 목록 항목 수와 같고 전부 대회 화면으로 가는 `<a>` |
| `08-contest-link-click-lands-on-contest.yml` | 대회 화면 | 첫 화면의 `contest-link` 를 눌러 그 대회 화면으로 간 결과 |

고치기 전 상태는 커밋 `6bb7325`(스냅숏 `06-…`), 고친 커밋은 `5f9762a`
(스냅숏 `07-…`, `08-…`)다.
