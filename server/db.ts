/**
 * DATABASE_URL 이 있으면 Neon(배포용), 없으면 내 컴퓨터의 .data 폴더(PGlite)에 저장한다. SQL 은 같다.
 */
export type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>
export type Phase = 'READY' | 'ACTIVE' | 'REVEAL'
export const PHASES: Phase[] = ['READY', 'ACTIVE', 'REVEAL']

let ready: Promise<Query> | null = null
export function db(): Promise<Query> {
  ready ??= connect()
    .then(async (q) => (await migrate(q), q))
    .catch((e) => {
      ready = null // 다음 요청에서 다시 시도
      throw e
    })
  return ready
}

async function connect(): Promise<Query> {
  const url = process.env.DATABASE_URL
  if (url) {
    const { neon } = await import('@neondatabase/serverless')
    const sql = neon(url)
    return async (text, params = []) => (await sql.query(text, params)) as never
  }
  if (process.env.VERCEL) throw new Error('DATABASE_URL 이 설정되지 않았어요')
  const { PGlite } = await import('@electric-sql/pglite')
  const { mkdirSync } = await import('node:fs')
  const dir = process.env.PGLITE_DIR
  if (!dir) mkdirSync('./.data', { recursive: true })
  const pg = new PGlite(dir ?? './.data/pglite')
  return async (text, params = []) => (await pg.query(text, params)).rows as never
}

async function migrate(q: Query) {
  await q(`create table if not exists players (
    id serial primary key,
    name text not null unique,
    pin_hash text,
    failed_attempts int not null default 0,
    locked_until timestamptz,
    session_version int not null default 0,
    wish jsonb,
    hints jsonb not null default '["","",""]',
    guess jsonb,
    survey jsonb,
    photo text,
    opened_at timestamptz
  )`)
  // 누가 누구를 챙기는지. 어떤 화면에도 이 표 전체를 보내지 않는다 (정체 공개 뒤의 /reveal 만 예외)
  await q(`alter table players add column if not exists letter text`)
  await q(`alter table players add column if not exists report jsonb, add column if not exists nick text`)
  await q(`create table if not exists pairs (
    santa_id int primary key references players(id),
    target_id int not null unique references players(id),
    check (santa_id <> target_id)
  )`)
  await q(`create table if not exists questions (
    id serial primary key,
    santa_id int not null references players(id),
    body text not null,
    answer text,
    seen boolean not null default false,
    created_at timestamptz not null default now()
  )`)
  await q(`create table if not exists settings (key text primary key, value text not null)`)
  await q(`insert into settings (key, value) values ('phase', 'READY') on conflict do nothing`)
  // 질문이 7개이던 때 저장한 답에서 뺀 질문(6번)의 답을 지운다
  await q(`update players set survey = survey #- '{a,5}' where jsonb_array_length(survey->'a') = 7`)
  const names = roster()
  if (names.length < 3) throw new Error('ROSTER 에 참가자를 3명 이상 넣어 주세요')
  for (const n of names) await q(`insert into players (name) values ($1) on conflict (name) do nothing`, [n])
}

/** 가나다순 */
export const roster = () =>
  [...new Set((process.env.ROSTER ?? '').split(',').map((s) => s.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'))

export async function getPhase(): Promise<Phase> {
  const q = await db()
  const [r] = await q<{ value: Phase }>(`select value from settings where key = 'phase'`)
  return r.value
}
