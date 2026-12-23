import { randomInt } from 'node:crypto'

export type Pair = { santaId: number; targetId: number }

/**
 * 섞은 뒤 한 바퀴로 잇는다 (i → i+1, 마지막 → 처음).
 * 3명 이상이면 자기 자신도, 서로를 뽑는 짝도 생기지 않는다.
 */
export function makeCycle(ids: readonly number[], rand: (max: number) => number = randomInt): Pair[] {
  if (ids.length < 3) throw new Error('배정에는 3명 이상이 필요해요')
  if (new Set(ids).size !== ids.length) throw new Error('중복된 참가자가 있어요')
  const o = [...ids]
  for (let i = o.length - 1; i > 0; i--) {
    const j = rand(i + 1)
    ;[o[i], o[j]] = [o[j], o[i]]
  }
  return o.map((santaId, i) => ({ santaId, targetId: o[(i + 1) % o.length] }))
}
