// 오픈라우터 호출. 이 파일은 서버에서만 쓴다.
//
// 공고 2.7.1항: 오픈라우터 키는 서버 환경변수에만 둔다. NEXT_PUBLIC_ 을
// 붙이지 않고, 클라이언트 컴포넌트에서 읽지 않는다. 이 모듈을 클라이언트
// 번들에 들어가는 곳에서 import 하지 않는다.
import 'server-only'

export type Draft = {
  body: string
  choices: [string, string, string, string]
  correct_choice: number
  criterion: string
  evidence: string
  evidence_source: string
}

const DEFAULT_MODEL = 'openai/gpt-4o-mini'

/**
 * 자료를 주고 4지선다 초안 하나를 받는다.
 * 키가 없거나 응답이 이상하면 Error 를 던진다 — 부르는 쪽이 result 에
 * 「실패」로 바꾼다 (공고 2.5절 2번).
 */
export async function draftQuestion(sourceText: string): Promise<Draft> {
  const key = process.env.OPENROUTER_API_KEY
  if (!key) throw new Error('오픈라우터 키가 설정되지 않았습니다')
  if (!sourceText.trim()) throw new Error('대회 자료가 비어 있습니다')

  const model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL

  const prompt = [
    '아래 <자료> 만 근거로 4지선다 문항 1개를 만들어라.',
    '반드시 JSON 객체 하나만 출력한다. 설명을 덧붙이지 않는다.',
    '형식: {"body": "...", "choices": ["...","...","...","..."],',
    '"correct_choice": 1, "criterion": "...", "evidence": "...",',
    '"evidence_source": "..."}',
    '',
    '규칙:',
    '- choices 는 정확히 4개이며 서로 달라야 한다.',
    '- correct_choice 는 1~4 의 정수로, choices 에서 정답의 자리이다.',
    '- evidence 는 <자료> 에 있는 문장을 **글자 그대로** 따온 것이어야 한다.',
    '  고치거나 줄이지 말고 그대로 복사한다.',
    '- evidence_source 는 그 근거가 자료의 어디인지 (예: "자료 3번째 문단").',
    '- body 에 「가장」「최초」「최고」「제일」「최대」「최소」 같은 최상급',
    '  표현을 쓰면 criterion 에 무엇을 기준으로 삼았는지 적는다.',
    '  최상급 표현이 없더라도 criterion 을 빈 문자열로 두지 않는다.',
    '',
    '<자료>',
    sourceText.slice(0, 12000),
    '</자료>',
  ].join('\n')

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.2,
    }),
    // 초안 하나를 기다리는 시간. 넘으면 「실패」로 처리한다.
    signal: AbortSignal.timeout(45_000),
  })

  if (!res.ok) {
    throw new Error(`오픈라우터 응답 ${res.status}`)
  }

  const json: unknown = await res.json()
  const content =
    (json as { choices?: { message?: { content?: string } }[] })?.choices?.[0]?.message?.content ?? ''

  const match = /\{[\s\S]*\}/.exec(content)
  if (!match) throw new Error('AI 응답에서 JSON을 찾지 못했습니다')

  let parsed: unknown
  try {
    parsed = JSON.parse(match[0])
  } catch {
    throw new Error('AI 응답의 JSON을 읽지 못했습니다')
  }

  const d = parsed as Partial<Draft>
  const choices = Array.isArray(d.choices) ? d.choices.map((c) => String(c ?? '').trim()) : []
  if (!d.body || choices.length !== 4) {
    throw new Error('AI 초안의 형식이 맞지 않습니다')
  }
  const correct = Number(d.correct_choice)

  return {
    body: String(d.body).trim().slice(0, 2000),
    choices: [choices[0], choices[1], choices[2], choices[3]],
    correct_choice: correct >= 1 && correct <= 4 ? correct : 1,
    criterion: String(d.criterion ?? '').trim().slice(0, 2000),
    evidence: String(d.evidence ?? '').trim().slice(0, 2000),
    evidence_source: String(d.evidence_source ?? '').trim().slice(0, 2000),
  }
}
