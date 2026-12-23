import { Hono, type Context, type Next } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { COOKIE, MAX_AGE_SEC, MAX_FAILS, PIN_RE, hashPin, issue, lockMinutes, read, verifyPin } from './auth.js'
import { romanize } from './romanize.js'
import { PHASES, db, getPhase, roster, type Phase } from './db.js'
import { makeCycle } from './matching.js'
import { HINT_DAYS, LAST_DAY, MAX_ASKS, REVEAL_DAY, SURVEY, WISH, WISH_DAY, cleanGuess, cleanLetter, cleanLine, cleanAbsent, cleanEnglish, cleanParty, cleanSurvey, cleanReport, cleanWish, surveyDone, today, type Guess, type Report, type Survey } from './rules.js'

type Me = { id: number; name: string; admin: boolean }
type Env = { Variables: { me: Me } }
type C = Context<Env>
export const app = new Hono<Env>().basePath('/api')

app.onError((err, c) => {
  console.error(err)
  return c.json({ error: '잠깐 문제가 생겼어요. 다시 해주세요' }, 500)
})
app.use('*', bodyLimit({ maxSize: 1_500_000, onError: (c) => c.json({ error: '사진이 너무 커요' }, 413) }))
app.use('*', async (c, next) => {
  await next()
  if (!c.res.headers.has('cache-control')) c.header('Cache-Control', 'no-store')
})

const bad = (c: Context, error: string, status: 400 | 401 | 403 | 404 | 409 | 423 = 400) => c.json({ error }, status)
const body = async (c: Context) => {
  const b = await c.req.json().catch(() => null)
  return (b && typeof b === 'object' ? b : {}) as Record<string, unknown>
}
/** New Year Party 시간과 장소. 정해지기 전에는 빈칸 */
async function getParty() {
  const q = await db()
  const [r] = await q<{ value: string }>(`select value from settings where key = 'party'`)
  return cleanParty(r ? JSON.parse(r.value) : null)
}
async function getAbsent() {
  const q = await db()
  const [r] = await q<{ value: string }>(`select value from settings where key = 'absent'`)
  return cleanAbsent(r ? JSON.parse(r.value) : null)
}
async function getEnglish() {
  const q = await db()
  const [r] = await q<{ value: string }>(`select value from settings where key = 'english'`)
  return cleanEnglish(r ? JSON.parse(r.value) : null)
}
const isAdmin = (name: string) => !!process.env.ADMIN_NAME && name === process.env.ADMIN_NAME.trim()

type Player = { id: number; name: string; wish: string[] | null; hints: string[]; guess: Guess | null; survey: Survey | null; opened: boolean; pin: boolean; photo: boolean; letter: boolean; report: Report | null; nick: string | null }
/** 봉투 번호와 화면 순서가 늘 같도록 가나다순으로 준다. 사진 원본은 무거워서 있는지만 본다 */
async function players(): Promise<(Player & { no: number })[]> {
  const q = await db()
  const rows = await q<Player>(
    `select id, name, wish, hints, guess, survey, opened_at is not null as opened, pin_hash is not null as pin, photo is not null as photo, letter is not null as letter, report, nick from players where name = any($1)`,
    [roster()],
  )
  return rows.sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((p, i) => ({ ...p, no: i + 1 }))
}

// ── 로그인 ──────────────────────────────────────────────
app.get('/players', async (c) => {
  const [all, en] = await Promise.all([players(), getEnglish()])
  return c.json(all.map((p) => ({ id: p.id, name: p.name, en: en[p.id] || romanize(p.name), nick: p.nick, no: p.no, hasPin: p.pin })))
})

const login = (c: Context, id: number, v: number) =>
  setCookie(c, COOKIE, issue(id, v), { httpOnly: true, sameSite: 'Lax', secure: !!process.env.VERCEL, path: '/', maxAge: MAX_AGE_SEC })

app.post('/auth/setup', async (c) => {
  const { id, pin } = await body(c)
  if (!Number.isInteger(id)) return bad(c, '없는 사람이에요', 404)
  if (typeof pin !== 'string' || !PIN_RE.test(pin)) return bad(c, '숫자 4자리로 정해주세요')
  const q = await db()
  const [r] = await q<{ id: number; session_version: number }>(
    `update players set pin_hash = $2, failed_attempts = 0, locked_until = null where id = $1 and pin_hash is null returning id, session_version`,
    [id, await hashPin(pin)],
  )
  if (!r) return bad(c, '이미 비밀번호가 있어요', 409)
  login(c, r.id, r.session_version)
  return c.json({ ok: true })
})

app.post('/auth/login', async (c) => {
  const { id, pin } = await body(c)
  if (!Number.isInteger(id)) return bad(c, '없는 사람이에요', 404)
  const q = await db()
  // 시도 1회를 먼저 차감해서, 한꺼번에 여러 번 보내도 잠금을 넘지 못한다
  const [t] = await q<{ id: number; pin_hash: string; failed_attempts: number; session_version: number }>(
    `update players set failed_attempts = failed_attempts + 1,
       locked_until = case when (failed_attempts + 1) % $2 = 0
         then now() + make_interval(mins => case when failed_attempts + 1 >= 15 then 1440 when failed_attempts + 1 >= 10 then 60 else 5 end) end
     where id = $1 and pin_hash is not null and (locked_until is null or locked_until <= now())
     returning id, pin_hash, failed_attempts, session_version`,
    [id, MAX_FAILS],
  )
  if (!t) return bad(c, '여러 번 틀려서 잠깐 잠겼어요. 조금 뒤에 다시 해주세요', 423)
  if (typeof pin !== 'string' || !PIN_RE.test(pin) || !(await verifyPin(pin, t.pin_hash))) {
    const left = (MAX_FAILS - (t.failed_attempts % MAX_FAILS)) % MAX_FAILS
    return bad(c, left ? `비밀번호가 달라요. ${left}번 더 해볼 수 있어요` : `여러 번 틀려서 ${lockMinutes(t.failed_attempts)}분 동안 잠겼어요`, 401)
  }
  await q(`update players set failed_attempts = 0, locked_until = null where id = $1`, [t.id])
  login(c, t.id, t.session_version)
  return c.json({ ok: true })
})

app.post('/auth/logout', (c) => {
  deleteCookie(c, COOKIE, { path: '/' })
  return c.json({ ok: true })
})

async function needLogin(c: C, next: Next) {
  const s = read(getCookie(c, COOKIE))
  const q = await db()
  const [p] = s ? await q<{ id: number; name: string; session_version: number }>(`select id, name, session_version from players where id = $1`, [s.pid]) : []
  if (!s || !p || p.session_version !== s.v || !roster().includes(p.name)) return bad(c, '다시 로그인해주세요', 401)
  c.set('me', { id: p.id, name: p.name, admin: isAdmin(p.name) })
  await next()
}
for (const path of ['/me', '/me/*', '/care', '/care/*', '/notes', '/notes/*', '/photo/*', '/reveal', '/admin', '/admin/*']) app.use(path, needLogin)
for (const path of ['/admin', '/admin/*'])
  app.use(path, async (c, next) => (c.get('me').admin ? next() : bad(c, '볼 수 없는 화면이에요', 403)))

// ── 내 것 ───────────────────────────────────────────────
app.get('/me', async (c) => {
  const me = c.get('me')
  const q = await db()
  const [phase, all] = [await getPhase(), await players()]
  const p = all.find((x) => x.id === me.id)!
  const day = today()
  const active = phase !== 'READY'
  const [n] = await q<{ to_answer: number; new_answers: number }>(
    `select (select count(*)::int from questions where answer is null and santa_id = (select santa_id from pairs where target_id = $1)) as to_answer,
            (select count(*)::int from questions where santa_id = $1 and answer is not null and not seen) as new_answers`,
    [me.id],
  )
  // 용의자 현황판: 표 수만. 누가 누구를 골랐는지는 보내지 않는다
  const votes = all.map((x) => ({ id: x.id, name: x.name, n: all.filter((y) => y.guess?.suspect === x.id).length })).filter((x) => x.n)
  return c.json({
    id: p.id, name: p.name, no: p.no, admin: me.admin, phase, today: day,
    days: { wish: WISH_DAY, hints: HINT_DAYS, last: LAST_DAY, reveal: REVEAL_DAY },
    party: await getParty(), absent: await getAbsent(), host: process.env.ADMIN_NAME?.trim() ?? '',
    players: all.map(({ id, name, nick, no }) => ({ id, name, nick, no })),
    ask: { wish: WISH, survey: SURVEY },
    wish: p.wish, hints: p.hints, guess: p.guess, survey: p.survey, surveyDone: surveyDone(p.survey), photo: p.photo, opened: p.opened, letter: p.letter, report: filled(p.report), nick: p.nick,
    hintsHere: active ? HINT_DAYS.filter((d) => d <= day).length : 0,
    toAnswer: n.to_answer, newAnswers: n.new_answers,
    votes: active ? votes.sort((a, b) => b.n - a.n) : [],
    count: { all: all.length, wish: all.filter((x) => x.wish?.[0]).length, survey: all.filter((x) => surveyDone(x.survey)).length },
  })
})

const save = async (id: number, col: 'wish' | 'hints' | 'guess' | 'survey', v: unknown) => {
  const q = await db()
  await q(`update players set ${col} = $2::jsonb where id = $1`, [id, JSON.stringify(v)])
}

// 닉네임. 비우면 다시 실명으로 보인다. 헷갈리지 않게 남의 닉네임이나 이름은 못 쓴다
app.put('/me/nick', async (c) => {
  const me = c.get('me')
  const nick = cleanLine((await body(c)).nick, 10)
  const same = (x: string | null) => x?.toLowerCase() === nick.toLowerCase()
  if (nick && (await players()).some((p) => p.id !== me.id && (same(p.nick) || same(p.name)))) return bad(c, '이미 쓰고 있는 이름이에요', 409)
  const q = await db()
  await q(`update players set nick = $2 where id = $1`, [me.id, nick && nick !== me.name ? nick : null])
  return c.json({ nick: nick !== me.name ? nick : '' })
})
app.put('/me/wish', async (c) => {
  const wish = cleanWish((await body(c)).wish)
  if (!wish[0]) return bad(c, '받고 싶은 것을 하나만이라도 적어주세요')
  await save(c.get('me').id, 'wish', wish)
  return c.json({ wish })
})

// 힌트는 배정된 뒤부터 쓴다. 이미 열린 힌트는 못 고친다. 비워 둔 채 열렸으면 늦게라도 쓸 수 있다
app.put('/me/hints', async (c) => {
  const me = c.get('me')
  const phase = await getPhase()
  if (phase === 'READY') return bad(c, '힌트는 나의 공주가 정해진 뒤에 쓸 수 있어요', 409)
  if (phase === 'REVEAL') return bad(c, '이제 고칠 수 없어요', 409)
  const { hints } = await body(c)
  const old = (await players()).find((p) => p.id === me.id)!.hints
  const next = HINT_DAYS.map((d, i) => (d <= today() && old[i] ? old[i] : cleanLine(Array.isArray(hints) ? hints[i] : '', 80)))
  await save(me.id, 'hints', next)
  return c.json({ hints: next })
})

app.put('/me/guess', async (c) => {
  const me = c.get('me')
  if ((await getPhase()) !== 'ACTIVE') return bad(c, '지금은 추리노트를 쓸 수 없어요', 409)
  const guess = cleanGuess(await body(c), (await players()).map((p) => p.id).filter((id) => id !== me.id))
  if (guess.suspect === null) return bad(c, '의심 가는 사람을 골라주세요')
  await save(me.id, 'guess', guess)
  return c.json({ guess })
})

app.put('/me/survey', async (c) => {
  const me = c.get('me')
  if ((await getPhase()) === 'REVEAL') return bad(c, '기억력 조사가 끝났어요', 409)
  const survey = cleanSurvey(await body(c), (await players()).map((p) => p.id).filter((id) => id !== me.id))
  await save(me.id, 'survey', survey)
  return c.json({ survey, done: surveyDone(survey) })
})

const JPEG = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/
app.put('/me/photo', async (c) => {
  const { photo } = await body(c)
  if (typeof photo !== 'string' || photo.length > 1_200_000 || !JPEG.test(photo)) return bad(c, '이 사진은 올릴 수 없어요')
  const q = await db()
  await q(`update players set photo = $2 where id = $1`, [c.get('me').id, photo.slice(23)])
  return c.json({ ok: true })
})
app.delete('/me/photo', async (c) => {
  const q = await db()
  await q(`update players set photo = null where id = $1`, [c.get('me').id])
  return c.json({ ok: true })
})
// 정체 공개 전에는 자기 사진만 볼 수 있다
app.get('/photo/:id', async (c) => {
  const id = Number(c.req.param('id'))
  if (!Number.isInteger(id)) return bad(c, '사진이 없어요', 404)
  if (id !== c.get('me').id && (await getPhase()) !== 'REVEAL') return bad(c, '1월 9일에 열려요', 403)
  const q = await db()
  const [r] = await q<{ photo: string | null }>(`select photo from players where id = $1`, [id])
  if (!r?.photo) return bad(c, '사진이 없어요', 404)
  return c.body(new Uint8Array(Buffer.from(r.photo, 'base64')), 200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-cache' })
})

// ── 챙길 사람 ───────────────────────────────────────────
const filled = (r: Report | null) => (r ?? []).filter((x) => x.t).length
type Q = { id: number; body: string; answer: string | null }
async function care(id: number) {
  const q = await db()
  const [t] = await q<{ name: string; wish: string[] | null; letter: string | null; report: Report | null }>(`select p.name, p.wish, s.letter, s.report from pairs x join players p on p.id = x.target_id join players s on s.id = x.santa_id where x.santa_id = $1`, [id])
  const asks = await q<Q>(`select id, body, answer from questions where santa_id = $1 order by id`, [id])
  return { ...t, asks, max: MAX_ASKS, canAsk: today() <= LAST_DAY && (await getPhase()) === 'ACTIVE' }
}
app.get('/care', async (c) => {
  const id = c.get('me').id
  const q = await db()
  const [p] = await q<{ opened: boolean }>(`select opened_at is not null as opened from players where id = $1`, [id])
  if ((await getPhase()) === 'READY' || !p.opened) return bad(c, '아직 봉투를 열지 않았어요', 409)
  const r = await care(id)
  await q(`update questions set seen = true where santa_id = $1 and answer is not null and not seen`, [id])
  return c.json(r)
})
app.post('/care/open', async (c) => {
  if ((await getPhase()) === 'READY') return bad(c, '아직 배정 전이에요', 409)
  const q = await db()
  await q(`update players set opened_at = coalesce(opened_at, now()) where id = $1`, [c.get('me').id])
  return c.json(await care(c.get('me').id))
})
// 챙길 사람에게 쓰는 편지. 정체 공개 때 봉투에서 나오고, 그전에는 쓴 사람만 볼 수 있다
app.put('/care/letter', async (c) => {
  const id = c.get('me').id
  if ((await getPhase()) !== 'ACTIVE') return bad(c, '지금은 편지를 쓸 수 없어요', 409)
  const letter = cleanLetter((await body(c)).text)
  const q = await db()
  await q(`update players set letter = $2 where id = $1`, [id, letter || null])
  return c.json({ letter })
})
app.put('/care/report', async (c) => {
  if ((await getPhase()) !== 'ACTIVE') return bad(c, '지금은 관찰 일지를 쓸 수 없어요', 409)
  const report = cleanReport((await body(c)).report)
  const q = await db()
  await q(`update players set report = $2::jsonb where id = $1`, [c.get('me').id, JSON.stringify(report)])
  return c.json({ report })
})
app.post('/care/ask', async (c) => {
  const id = c.get('me').id
  const text = cleanLine((await body(c)).text, 100)
  if (!text) return bad(c, '질문을 적어주세요')
  if ((await getPhase()) !== 'ACTIVE' || today() > LAST_DAY) return bad(c, '질문은 1월 8일까지 보낼 수 있어요', 409)
  const q = await db()
  const [r] = await q(`insert into questions (santa_id, body) select $1, $2 where (select count(*) from questions where santa_id = $1) < $3 returning id`, [id, text, MAX_ASKS])
  if (!r) return bad(c, `질문 ${MAX_ASKS}개를 모두 썼어요`, 409)
  return c.json(await care(id))
})

// ── 추리노트: 내 마니또가 남긴 힌트와 질문. 누구인지 알 수 있는 값은 절대 넣지 않는다 ──
app.get('/notes', async (c) => {
  const id = c.get('me').id
  const phase = await getPhase()
  if (phase === 'READY') return c.json({ hints: HINT_DAYS.map((day) => ({ day, open: false, text: '' })), asks: [] })
  const q = await db()
  const [s] = await q<{ hints: string[] }>(`select p.hints from pairs x join players p on p.id = x.santa_id where x.target_id = $1`, [id])
  const asks = await q<Q>(`select id, body, answer from questions where santa_id = (select santa_id from pairs where target_id = $1) order by id`, [id])
  const day = today()
  return c.json({ hints: HINT_DAYS.map((d, i) => ({ day: d, open: d <= day, text: d <= day ? (s?.hints[i] ?? '') : '' })), asks })
})
app.post('/notes/:id/answer', async (c) => {
  const text = cleanLine((await body(c)).text, 100)
  const qid = Number(c.req.param('id'))
  if (!text) return bad(c, '답장을 적어주세요')
  if (!Number.isInteger(qid)) return bad(c, '없는 질문이에요', 404)
  const q = await db()
  const [r] = await q(
    `update questions set answer = $3 where id = $1 and answer is null and santa_id = (select santa_id from pairs where target_id = $2) returning id`,
    [qid, c.get('me').id, text],
  )
  return r ? c.json({ ok: true }) : bad(c, '이미 답장했어요', 409)
})

// ── 정체 공개 ───────────────────────────────────────────
const shuffle = <T>(a: T[]) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
app.get('/reveal', async (c) => {
  if ((await getPhase()) !== 'REVEAL') return bad(c, '1월 9일에 열려요', 403)
  const q = await db()
  const all = await players()
  const pairs = await q<{ santa_id: number; target_id: number }>(`select santa_id, target_id from pairs`)
  const asks = await q<Q & { santa_id: number }>(`select id, santa_id, body, answer from questions order by id`)
  const letters = await q<{ id: number; letter: string }>(`select id, letter from players where letter is not null`)
  const survey = SURVEY.map((s, i) => {
    const got = all.filter((p) => p.survey && p.survey.a[i] !== '' && p.survey.a[i] !== null)
    if (s.kind === 'pick') return { ...s, votes: all.map((p) => ({ name: p.name, n: got.filter((x) => x.survey!.a[i] === p.id).length })).filter((x) => x.n).sort((a, b) => b.n - a.n) }
    return { ...s, answers: shuffle(got.map((p) => ({ text: String(p.survey!.a[i]), name: p.name }))) }
  })
  return c.json({
    survey,
    photos: shuffle(all.filter((p) => p.photo).map((p) => ({ id: p.id, name: p.name }))),
    people: all.map((p) => ({
      id: p.id, name: p.name, no: p.no, guess: p.guess,
      santa: pairs.find((x) => x.target_id === p.id)?.santa_id,
      letter: letters.find((l) => l.id === pairs.find((x) => x.target_id === p.id)?.santa_id)?.letter ?? null, // 내 마니또가 나에게 쓴 편지
      report: all.find((s) => s.id === pairs.find((x) => x.target_id === p.id)?.santa_id)?.report ?? null, // 내 마니또가 쓴 관찰 일지
      asks: asks.filter((a) => a.santa_id === pairs.find((x) => x.target_id === p.id)?.santa_id).map((a) => ({ body: a.body, answer: a.answer })),
    })),
  })
})

// ── 운영 (ADMIN_NAME 한 명만). 짝에 관한 내용은 여기서도 보내지 않는다 ──
/** 친구가 한 명이라도 비번을 정했으면 진짜 내용이 있다고 보고 전체 초기화를 막는다 */
const friendsIn = (all: Player[]) => all.some((p) => p.pin && !isAdmin(p.name))
app.get('/admin', async (c) => {
  const all = await players(), en = await getEnglish()
  return c.json({
    party: await getParty(), absent: await getAbsent(),
    phase: await getPhase(), today: today(), canReset: !friendsIn(all),
    ready: all.every((p) => p.wish?.[0]),
    people: all.map((p) => ({ id: p.id, name: p.name, en: en[p.id] || romanize(p.name), pin: p.pin, wish: !!p.wish?.[0], opened: p.opened, hints: p.hints.filter(Boolean).length, guess: p.guess != null, letter: p.letter, report: filled(p.report), survey: surveyDone(p.survey), photo: p.photo })),
  })
})
app.post('/admin/phase', async (c) => {
  const to = (await body(c)).to as Phase
  const from = await getPhase()
  if (PHASES.indexOf(to) !== PHASES.indexOf(from) + 1) return bad(c, '지금은 누를 수 없어요', 409)
  const q = await db()
  if (to === 'ACTIVE') {
    const all = await players()
    if (!all.every((p) => p.wish?.[0])) return bad(c, '아직 위시를 안 쓴 사람이 있어요', 409)
    const [{ n }] = await q<{ n: number }>(`select count(*)::int as n from pairs`)
    if (!n) {
      const pairs = makeCycle(all.map((p) => p.id))
      // 한 문장으로 넣어서 일부만 저장되는 일이 없다. 결과는 로그에도 남기지 않는다
      await q(
        `insert into pairs (santa_id, target_id) values ${pairs.map((_, i) => `($${i * 2 + 1}, $${i * 2 + 2})`).join(', ')}`,
        pairs.flatMap((p) => [p.santaId, p.targetId]),
      )
    }
  }
  await q(`update settings set value = $1 where key = 'phase' and value = $2`, [to, from])
  return c.json({ phase: to })
})
app.put('/admin/party', async (c) => {
  const party = cleanParty(await body(c))
  const q = await db()
  await q(`insert into settings (key, value) values ('party', $1) on conflict (key) do update set value = excluded.value`, [JSON.stringify(party)])
  return c.json({ party })
})
app.put('/admin/absent', async (c) => {
  const absent = cleanAbsent(await body(c))
  const q = await db()
  await q(`insert into settings (key, value) values ('absent', $1) on conflict (key) do update set value = excluded.value`, [JSON.stringify(absent)])
  return c.json({ absent })
})
app.put('/admin/english', async (c) => {
  const english = cleanEnglish(await body(c))
  const q = await db()
  await q(`insert into settings (key, value) values ('english', $1) on conflict (key) do update set value = excluded.value`, [JSON.stringify(english)])
  return c.json({ english })
})
app.post('/admin/reset-pin', async (c) => {
  const { id } = await body(c)
  if (!Number.isInteger(id)) return bad(c, '없는 사람이에요', 404)
  const q = await db()
  await q(`update players set pin_hash = null, failed_attempts = 0, locked_until = null, session_version = session_version + 1 where id = $1`, [id])
  return c.json({ ok: true })
})
app.post('/admin/reset-all', async (c) => {
  if (friendsIn(await players())) return bad(c, '친구들이 쓰기 시작해서 초기화할 수 없어요', 409)
  if ((await body(c)).confirm !== '초기화') return bad(c, '초기화라고 적어주세요')
  const q = await db()
  await q(`delete from questions`)
  await q(`delete from pairs`)
  await q(`update settings set value = 'READY' where key = 'phase'`)
  await q(`update players set pin_hash = null, failed_attempts = 0, locked_until = null, session_version = session_version + 1, wish = null, hints = '["","",""]', guess = null, survey = null, photo = null, letter = null, report = null, nick = null, opened_at = null`)
  return c.json({ ok: true })
})
