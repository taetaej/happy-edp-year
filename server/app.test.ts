import { beforeAll, describe, expect, it, vi } from 'vitest'

// 실제 DB 대신 메모리 DB 로 7명이 처음부터 끝까지 써 본다
process.env.PGLITE_DIR = 'memory://'
process.env.ROSTER = '바다,가람,나무,다온,라온,마루,사랑'
process.env.ADMIN_NAME = '나무'
process.env.EDP_TODAY = '2026-12-26'
delete process.env.DATABASE_URL
const { app } = await import('./app.js')
const { romanize } = await import('./romanize.js')
const { makeCycle } = await import('./matching.js')

type Who = { id: number; name: string; cookie: string }
const who: Who[] = []
async function call(w: Who | null, path: string, method = 'GET', data?: unknown) {
  const r = await app.request('/api' + path, { method, headers: { ...(w ? { Cookie: w.cookie } : {}), ...(data ? { 'Content-Type': 'application/json' } : {}) }, body: data ? JSON.stringify(data) : undefined })
  const text = await r.text()
  let j: any = text
  try { j = JSON.parse(text) } catch { /* 사진 */ }
  return { s: r.status, j, text, r }
}
async function sign(id: number, name: string, path = '/auth/setup', pin = '1234') {
  const r = await call(null, path, 'POST', { id, pin })
  return { s: r.s, w: { id, name, cookie: r.r.headers.get('set-cookie')?.split(';')[0] ?? '' } }
}
const admin = () => who.find((w) => w.name === '나무')!
const JPG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q=='

describe('배정', () => {
  it('자기 자신이나 서로를 뽑는 경우가 없다', () => {
    for (let n = 0; n < 3000; n++) {
      const p = makeCycle([1, 2, 3, 4, 5, 6, 7]), to = new Map(p.map((x) => [x.santaId, x.targetId]))
      expect(new Set(to.values()).size).toBe(7)
      for (const [a, b] of to) { expect(a).not.toBe(b); expect(to.get(b)).not.toBe(a) }
    }
  })
})

describe('처음부터 끝까지', () => {
  beforeAll(async () => {
    const { j } = await call(null, '/players')
    expect(j.map((p: any) => p.name)).toEqual(['가람', '나무', '다온', '라온', '마루', '바다', '사랑'])
    for (const p of j) who.push((await sign(p.id, p.name)).w)
  }, 60_000)

  it('비밀번호: 한 번만 정하고, 틀리면 막고, 5번이면 잠근다', async () => {
    const w = who[6]
    expect((await sign(w.id, w.name)).s).toBe(409)
    expect((await call(null, '/me')).s).toBe(401)
    expect((await call({ ...w, cookie: w.cookie.slice(0, -3) + 'abc' }, '/me')).s).toBe(401)
    for (let i = 0; i < 5; i++) expect((await sign(w.id, w.name, '/auth/login', '0000')).s).toBe(401)
    expect((await sign(w.id, w.name, '/auth/login')).s).toBe(423)
    expect((await call(admin(), '/admin/reset-pin', 'POST', { id: w.id })).s).toBe(200)
    expect((await call(w, '/me')).s).toBe(401)
    who[6] = (await sign(w.id, w.name)).w
    expect((await call(who[6], '/me')).s).toBe(200)
  })

  it('운영 화면은 운영자만', async () => {
    for (const w of who.filter((x) => x !== admin())) {
      expect((await call(w, '/admin')).s).toBe(403)
      expect((await call(w, '/admin/phase', 'POST', { to: 'ACTIVE' })).s).toBe(403)
      expect((await call(w, '/admin/reset-all', 'POST', { confirm: '초기화' })).s).toBe(403)
      expect((await call(w, '/admin/reset-pin', 'POST', { id: 1 })).s).toBe(403)
    }
  })

  it('못 온 친구에게 남기는 말은 운영자만 적고, 로그인해야 보인다', async () => {
    const p = { name: '아무개', text: '얼른 나아' }
    for (const w of who.filter((x) => x !== admin())) expect((await call(w, '/admin/absent', 'PUT', p)).s).toBe(403)
    expect((await call(admin(), '/admin/absent', 'PUT', p)).s).toBe(200)
    for (const w of who) expect((await call(w, '/me')).j.absent).toEqual(p)
    expect((await call(null, '/players')).text).not.toContain('아무개')
  })

  it('봉투의 영어 이름은 자동으로 붙고 운영자만 고친다', async () => {
    expect(['홍길동', '김하늘', '유준수', '박이솔', '조하늘', 'Mia'].map(romanize)).toEqual(['Hong Gildong', 'Kim Haneul', 'Yoo Joonsu', 'Park Isol', 'Jo Haneul', 'Mia'])
    const id = who[0].id, en = async () => (await call(null, '/players')).j.find((p: any) => p.id === id).en
    const auto = await en()
    expect(auto).toMatch(/^[A-Z][A-Za-z ]+$/)
    for (const w of who.filter((x) => x !== admin())) expect((await call(w, '/admin/english', 'PUT', { [id]: 'Nope' })).s).toBe(403)
    expect((await call(admin(), '/admin/english', 'PUT', { [id]: ' Ba  Dah ' })).s).toBe(200)
    expect(await en()).toBe('Ba Dah')
    await call(admin(), '/admin/english', 'PUT', { [id]: '' })
    expect(await en()).toBe(auto)
  })

  it('파티 시간과 장소는 운영자만 적고 모두가 본다', async () => {
    expect((await call(who[0], '/me')).j.party).toEqual({ time: '', place: '', memo: '' })
    const p = { time: '오후 6시', place: '어딘가', memo: '' }
    for (const w of who.filter((x) => x !== admin())) expect((await call(w, '/admin/party', 'PUT', p)).s).toBe(403)
    await call(admin(), '/admin/party', 'PUT', { time: 'x' })
    expect((await call(admin(), '/admin/party', 'PUT', p)).s).toBe(200)
    for (const w of who) expect((await call(w, '/me')).j.party).toEqual(p)
    expect((await call(null, '/me')).s).toBe(401)
    expect((await call(null, '/players')).text).not.toContain('어딘가')
  })

  it('모두 위시를 써야 배정된다', async () => {
    expect((await call(who[0], '/me/wish', 'PUT', { wish: [' ', 'x'] })).s).toBe(400)
    for (const w of who.slice(1)) expect((await call(w, '/me/wish', 'PUT', { wish: ['선물 ' + w.name, '', '', ''] })).s).toBe(200)
    expect((await call(admin(), '/admin/phase', 'POST', { to: 'ACTIVE' })).s).toBe(409)
    expect((await call(admin(), '/admin/phase', 'POST', { to: 'REVEAL' })).s).toBe(409)
    expect((await call(who[0], '/care')).s).toBe(409)
    expect((await call(who[0], '/me/hints', 'PUT', { hints: ['a', 'b', 'c'] })).s).toBe(409)
    expect((await call(who[0], '/care/letter', 'PUT', { text: 'x' })).s).toBe(409)
    await call(who[0], '/me/wish', 'PUT', { wish: ['선물 가람'] })
    expect((await call(admin(), '/admin/phase', 'POST', { to: 'ACTIVE' })).s).toBe(200)
  })

  const target = new Map<string, string>()
  it('챙길 사람은 봉투를 연 뒤 나만 본다', async () => {
    expect((await call(who[0], '/care')).s).toBe(409)
    for (const w of who) {
      const { j } = await call(w, '/care/open', 'POST')
      expect(j.wish[0]).toBe('선물 ' + j.name)
      target.set(w.name, j.name)
    }
    expect(new Set(target.values()).size).toBe(7)
  })
  const giftee = (w: Who) => who.find((x) => x.name === target.get(w.name))!

  it('힌트는 날짜가 되어야 열리고, 열린 뒤에는 못 고친다', async () => {
    const w = who[0]
    await call(w, '/me/hints', 'PUT', { hints: ['하나', '둘', '셋'] })
    expect((await call(giftee(w), '/notes')).text).not.toMatch(/하나|둘|셋/)
    process.env.EDP_TODAY = '2027-01-05'
    const n = await call(giftee(w), '/notes')
    expect(n.j.hints.map((h: any) => h.text)).toEqual(['하나', '둘', ''])
    const r = await call(w, '/me/hints', 'PUT', { hints: ['바꿈', '바꿈', '새 힌트'] })
    expect(r.j.hints).toEqual(['하나', '둘', '새 힌트'])
  })

  it('익명 질문은 3개까지, 받은 사람만 답한다', async () => {
    const w = who[0], g = giftee(w)
    for (let i = 0; i < 3; i++) expect((await call(w, '/care/ask', 'POST', { text: '질문' + i })).s).toBe(200)
    expect((await call(w, '/care/ask', 'POST', { text: '네번째' })).s).toBe(409)
    const n = await call(g, '/notes')
    expect(n.j.asks).toHaveLength(3)
    expect(Object.keys(n.j.asks[0]).sort()).toEqual(['answer', 'body', 'id'])
    const other = who.find((x) => x !== g)!
    expect((await call(other, `/notes/${n.j.asks[0].id}/answer`, 'POST', { text: '가로채기' })).s).toBe(409)
    expect((await call(g, `/notes/${n.j.asks[0].id}/answer`, 'POST', { text: '답' })).s).toBe(200)
    expect((await call(w, '/me')).j.newAnswers).toBe(1)
    expect((await call(w, '/care')).j.asks[0].answer).toBe('답')
    expect((await call(w, '/me')).j.newAnswers).toBe(0)
  })

  it('편지는 배정 뒤에 쓰고, 공개 전에는 쓴 사람만 본다', async () => {
    for (const w of who) expect((await call(w, '/care/letter', 'PUT', { text: '편지 ' + w.name + '\n둘째 줄' })).s).toBe(200)
    for (const w of who) {
      expect((await call(w, '/care')).j.letter).toBe('편지 ' + w.name + '\n둘째 줄')
      for (const u of ['/me', '/notes', '/reveal']) expect((await call(w, u)).text).not.toContain('편지 ')
    }
    expect((await call(admin(), '/admin')).text).not.toContain('편지 ')
  })

  it('관찰 일지도 공개 전에는 쓴 사람만 본다', async () => {
    for (const w of who) {
      const r = await call(w, '/care/report', 'PUT', { report: [{ t: '# 키워드' + w.name, why: '이유다' }, { t: '' }, null, { t: '영화' }] })
      expect(r.j.report).toEqual([{ t: '키워드' + w.name, why: '이유다' }, { t: '', why: '' }, { t: '', why: '' }, { t: '영화', why: '' }, { t: '', why: '' }])
    }
    for (const w of who) {
      expect((await call(w, '/care')).j.report[0].t).toBe('키워드' + w.name)
      expect((await call(w, '/me')).j.report).toBe(2)
      for (const u of ['/me', '/notes', '/reveal', '/admin']) expect((await call(w, u)).text).not.toContain('키워드' + w.name)
    }
  })

  it('닉네임은 겹칠 수 없고 비우면 실명으로 돌아간다', async () => {
    expect((await call(who[0], '/me/nick', 'PUT', { nick: '  눈사람 ' })).j.nick).toBe('눈사람')
    expect((await call(who[1], '/me/nick', 'PUT', { nick: '눈사람' })).s).toBe(409)
    expect((await call(who[1], '/me/nick', 'PUT', { nick: who[2].name })).s).toBe(409)
    expect((await call(who[1], '/me')).j.players.find((p: any) => p.id === who[0].id).nick).toBe('눈사람')
    expect((await call(null, '/players')).j.find((p: any) => p.id === who[0].id).nick).toBe('눈사람')
    await call(who[0], '/me/nick', 'PUT', { nick: '' })
    expect((await call(who[0], '/me')).j.nick).toBe(null)
    expect((await call(null, '/me/nick', 'PUT', { nick: 'x' })).s).toBe(401)
  })

  it('현황판에는 표 수만 나온다', async () => {
    for (const w of who) await call(w, '/me/guess', 'PUT', { suspect: who.find((x) => x !== w)!.id, conf: 70, why: '이유' + w.name, to: '한마디' })
    expect((await call(who[0], '/me/guess', 'PUT', { suspect: who[0].id })).s).toBe(400)
    const m = await call(who[0], '/me')
    expect(m.j.votes.reduce((a: number, v: any) => a + v.n, 0)).toBe(7)
    expect(m.text).not.toContain('이유' + who[3].name)
  })

  it('공개 전에는 짝, 남의 사진, 조사 답이 새지 않는다', async () => {
    for (const w of who) {
      expect((await call(w, '/me/photo', 'PUT', { photo: JPG })).s).toBe(200)
      await call(w, '/me/survey', 'PUT', { a: ['장면 ' + w.name, who.find((x) => x !== w)!.id, who.find((x) => x !== w)!.id, 'b', 'c', '비밀 ' + w.name, 'd'] })
    }
    expect((await call(who[0], '/me/photo', 'PUT', { photo: 'data:image/svg+xml;base64,PHN2Zz4=' })).s).toBe(400)
    expect((await call(who[0], `/photo/${who[1].id}`)).s).toBe(403)
    expect((await call(who[0], `/photo/${who[0].id}`)).s).toBe(200)
    for (const w of who) expect((await call(w, '/reveal')).s).toBe(403)
    const a = await call(admin(), '/admin')
    expect(a.text).not.toMatch(/santa|target|suspect|장면/)
    expect((await call(who[0], '/me')).text).not.toMatch(/santa|target/)
    expect((await call(who[0], '/me')).j.count.survey).toBe(7)
  })

  it('친구가 들어와 있으면 전체 초기화를 막는다', async () => {
    expect((await call(admin(), '/admin/reset-all', 'POST', { confirm: '초기화' })).s).toBe(409)
  })

  it('공개하면 한 바퀴로 이어지고, 뺀 질문의 답은 어디에도 없다', async () => {
    process.env.EDP_TODAY = '2027-01-09'
    expect((await call(admin(), '/admin/phase', 'POST', { to: 'REVEAL' })).s).toBe(200)
    const { j } = await call(who[0], '/reveal')
    let p = j.people[0]
    const seen = new Set<number>()
    while (!seen.has(p.id)) { seen.add(p.id); expect(target.get(j.people.find((x: any) => x.id === p.santa).name)).toBe(p.name); p = j.people.find((x: any) => x.id === p.santa) }
    expect(seen.size).toBe(7)
    for (const x of j.people) expect(x.letter).toBe('편지 ' + j.people.find((y: any) => y.id === x.santa).name + '\n둘째 줄')
    expect((await call(who[0], '/care/letter', 'PUT', { text: 'x' })).s).toBe(409)
    for (const x of j.people) expect(x.report[0].t).toBe('키워드' + j.people.find((y: any) => y.id === x.santa).name)
    expect((await call(who[0], '/care/report', 'PUT', { report: [] })).s).toBe(409)
    expect(j.survey.length).toBe(6)
    expect(j.survey[5].answers.every((a: any) => a.text === 'd')).toBe(true)
    expect(JSON.stringify(j)).not.toContain('비밀 ')
    expect(j.survey[0].answers.every((a: any) => a.text === '장면 ' + a.name)).toBe(true)
    expect((await call(who[0], `/photo/${who[1].id}`)).r.headers.get('content-type')).toBe('image/jpeg')
    expect((await call(who[0], '/me/guess', 'PUT', { suspect: who[1].id })).s).toBe(409)
    expect((await call(who[0], '/care/ask', 'POST', { text: 'x' })).s).toBe(409)
  })

  it('운영자 혼자일 때만 전체 초기화가 된다', async () => {
    const boss = admin()
    for (const w of who.filter((x) => x !== boss)) {
      expect((await call(boss, '/admin')).j.canReset).toBe(false)
      expect((await call(boss, '/admin/reset-all', 'POST', { confirm: '초기화' })).s).toBe(409)
      await call(boss, '/admin/reset-pin', 'POST', { id: w.id })
    }
    expect((await call(boss, '/admin')).j.canReset).toBe(true)
    expect((await call(admin(), '/admin/reset-all', 'POST', { confirm: 'x' })).s).toBe(400)
    expect((await call(admin(), '/admin/reset-all', 'POST', { confirm: '초기화' })).s).toBe(200)
    expect((await call(who[0], '/me')).s).toBe(401)
    expect((await call(null, '/players')).j.every((x: any) => !x.hasPin)).toBe(true)
  })
})
vi.setConfig({ testTimeout: 30_000 })
