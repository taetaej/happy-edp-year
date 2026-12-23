// 날짜, 질문, 글자 수 같은 규칙은 여기 한 곳에 둔다. 화면에는 /api/me 로 내려보낸다.
export const OPEN_DAY = '2026-12-27' // 이 날부터는 전체 초기화를 막는다
export const HINT_DAYS = ['2027-01-02', '2027-01-05', '2027-01-07'] as const
export const LAST_DAY = '2027-01-08' // 익명 질문, 기억력 조사 마지막 날
export const REVEAL_DAY = '2027-01-09'
export const MAX_ASKS = 3

export const WISH = [
  { label: '받고 싶은 것', help: '하나여도, 여러 개여도 좋아요. 링크도 돼요.', hold: '예: 핸드크림, 따뜻한 양말' },
  { label: '요즘 꽂힌 것', help: '선물 고를 때 제일 좋은 단서예요.', hold: '예: 필름 카메라, 말차' },
  { label: '사이즈나 취향', help: '옷, 신발 사이즈나 좋아하는 색을 적어요.', hold: '예: 신발 240, 무채색 좋아함' },
  { label: '이건 사양할게요', help: '이미 있거나 못 쓰는 걸 알려주세요.', hold: '예: 향 강한 것, 견과류' },
] as const

/** pick = 친구 고르기, text = 한 줄. secret = 익명을 고를 수 있는 질문 */
export const SURVEY: readonly { q: string; kind: 'pick' | 'text'; secret?: boolean }[] = [
  { q: 'EDP 하면 제일 먼저 떠오르는 장면은?', kind: 'text' },
  { q: '우리 중 그때랑 제일 안 변한 사람은?', kind: 'pick' },
  { q: '그때는 상상도 못 했는데, 제일 많이 변한 사람은?', kind: 'pick' },
  { q: '아직도 생각하면 웃긴 사건은?', kind: 'text' },
  { q: '그때 우리가 맨날 가던 곳, 맨날 먹던 것은?', kind: 'text' },
  { q: '이제는 말할 수 있다! 그때 못 했던 말은?', kind: 'text', secret: true },
  { q: '그때로 하루만 돌아가면 다같이 뭐 할래?', kind: 'text' },
]

/** 한국 날짜 YYYY-MM-DD. 내 컴퓨터에서만 EDP_TODAY 로 바꿔 볼 수 있다 */
export function today(): string {
  const fake = process.env.EDP_TODAY
  if (!process.env.VERCEL && fake && /^\d{4}-\d\d-\d\d$/.test(fake)) return fake
  return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)
}

const one = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const multi = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max) : '')
const obj = (v: unknown) => (v && typeof v === 'object' ? v : {}) as Record<string, unknown>

export const cleanLine = one
export const cleanWish = (v: unknown) => WISH.map((_, i) => multi(Array.isArray(v) ? v[i] : '', 500))

export type Guess = { suspect: number | null; conf: number; why: string; to: string }
export function cleanGuess(v: unknown, others: readonly number[]): Guess {
  const o = obj(v)
  const c = Number(o.conf)
  return {
    suspect: typeof o.suspect === 'number' && others.includes(o.suspect) ? o.suspect : null,
    conf: Number.isFinite(c) ? Math.round(Math.min(100, Math.max(0, c))) : 50,
    why: one(o.why, 100),
    to: one(o.to, 100),
  }
}

export type Survey = { a: (string | number | null)[]; secret: boolean }
export function cleanSurvey(v: unknown, others: readonly number[]): Survey {
  const o = obj(v)
  const a = Array.isArray(o.a) ? o.a : []
  return {
    a: SURVEY.map((s, i) => (s.kind === 'text' ? one(a[i], 120) : typeof a[i] === 'number' && others.includes(a[i]) ? a[i] : null)),
    secret: o.secret === true,
  }
}
export const surveyDone = (s: Survey | null) => !!s && s.a.every((x) => x !== '' && x !== null)
