import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>

export const PIN_RE = /^\d{4}$/
export const MAX_FAILS = 5 // 이만큼 틀릴 때마다 잠긴다
export const LOCK_MINUTES = 5
/** 🔒 잠기는 시간 (분): 5번 → 5분, 10번 → 1시간, 15번부터 → 하루씩. 4자리 PIN 을 다 넣어 보려면 몇 년이 걸린다 */
export const lockMinutes = (fails: number) => (fails >= 15 ? 24 * 60 : fails >= 10 ? 60 : LOCK_MINUTES)

export async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scrypt(pin, salt, 32)
  return `${salt.toString('base64url')}.${key.toString('base64url')}`
}

export async function verifyPin(pin: string, stored: string): Promise<boolean> {
  const [saltB64, keyB64] = stored.split('.')
  const expected = Buffer.from(keyB64, 'base64url')
  const actual = await scrypt(pin, Buffer.from(saltB64, 'base64url'), expected.length)
  return timingSafeEqual(actual, expected)
}

// ── 세션 쿠키: base64url(JSON).HMAC ──────────────────────────────
export const COOKIE = 'edp_session'
// 각자 자기 휴대폰으로 쓰니까 30일 동안 로그인해 둔다
export const MAX_AGE_SEC = 60 * 60 * 24 * 30

function secret(): string {
  const s = process.env.SESSION_SECRET
  if (s) return s
  if (process.env.VERCEL) throw new Error('SESSION_SECRET 가 설정되지 않았어요')
  return 'local-dev-only-secret'
}

const sign = (body: string) => createHmac('sha256', secret()).update(body).digest('base64url')

export type Session = { pid: number; v: number; exp: number }

export function issue(pid: number, v: number): string {
  const body = Buffer.from(JSON.stringify({ pid, v, exp: Date.now() + MAX_AGE_SEC * 1000 })).toString('base64url')
  return `${body}.${sign(body)}`
}

export function read(value: string | undefined): Session | null {
  if (!value) return null
  const [body, mac] = value.split('.')
  if (!body || !mac) return null
  const a = Buffer.from(mac)
  const b = Buffer.from(sign(body))
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  const s = JSON.parse(Buffer.from(body, 'base64url').toString()) as Session
  return s.exp > Date.now() ? s : null
}
