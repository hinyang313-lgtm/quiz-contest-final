// DB 함수와 트리거가 던지는 ERR_* 를 화면 글로 바꾼다.
//
// 공고 2.6절: result 의 글은 첫 낱말로 구분한다 —
//   제출 / 지각 / 막힘 / 실패.
// 금지된 동작은 「막힘」으로 시작해야 한다.

const MESSAGES: Record<string, string> = {
  ERR_AUTH: '로그인이 필요합니다',
  ERR_NOT_PLAYER: '응시자만 응시할 수 있습니다',
  ERR_NOT_SETTER: '그 대회의 출제자만 할 수 있습니다',
  ERR_NO_CONTEST: '그런 대회가 없습니다',
  ERR_NO_QUESTION: '그런 문항이 없습니다',
  ERR_OWN_CONTEST: '자기가 만든 대회에는 응시할 수 없습니다',
  ERR_NOT_OPEN: '지금은 응시를 시작할 수 없습니다 (시작 시각과 종료 시각 사이에만)',
  ERR_QUESTION_COUNT: '승인한 문항이 5개 이상 20개 이하일 때만 응시할 수 있습니다',
  ERR_ALREADY_ATTEMPTED: '한 대회에는 한 번만 응시할 수 있습니다',
  ERR_ALREADY_SUBMITTED: '이미 제출한 답안은 고칠 수 없습니다',
  ERR_NOT_OWNER: '자기 응시만 다룰 수 있습니다',
  ERR_LENGTH_MISMATCH: '보낸 답안의 개수가 맞지 않습니다',
  ERR_DUPLICATE_QUESTION: '같은 문항이 두 번 들어 있습니다',
  ERR_CHOICE_RANGE: '선택지 번호는 1~4 입니다',
  ERR_FOREIGN_QUESTION: '이 응시의 문항이 아닙니다',
  ERR_STARTED: '대회 시작 시각이 지나 고칠 수 없습니다',
  ERR_STARTS_PAST: '시작 시각을 과거로 둘 수 없습니다',
  ERR_DURATION: '대회 길이는 6분 이상 24시간 이하여야 합니다',
  ERR_MOVE_CONTEST: '문항을 다른 대회로 옮길 수 없습니다',
  ERR_ALREADY_APPROVED: '이미 승인한 문항입니다',
  ERR_CRITERION: '최상급 표현이 있으면 판단 기준을 적어야 합니다',
  ERR_EVIDENCE: '근거 문장이 대회 자료에 그대로 있어야 합니다',
  ERR_SOURCE: '근거의 출처를 적어야 합니다',
  ERR_CHOICES: '선택지 4개가 서로 달라야 합니다',
}

/** DB 오류를 「막힘: 이유」로 바꾼다. */
export function blockedMessage(err: unknown): string {
  const raw =
    typeof err === 'object' && err && 'message' in err
      ? String((err as { message: unknown }).message)
      : String(err)

  for (const code of Object.keys(MESSAGES)) {
    if (raw.includes(code)) return `막힘: ${MESSAGES[code]}`
  }
  // 권한/정책 거부도 막힘이다
  if (raw.includes('row-level security') || raw.includes('permission denied')) {
    return '막힘: 권한이 없습니다'
  }
  // DB 메시지 원문(제약 이름 등)은 주소줄과 result 요소에 그대로 찍힌다.
  // DESIGN.md 17절대로 원문은 서버 로그에만 남기고 화면에는 일반 문구를 쓴다.
  console.error('[blockedMessage] 표에 없는 오류:', raw)
  return '막힘: 요청을 처리할 수 없습니다'
}
