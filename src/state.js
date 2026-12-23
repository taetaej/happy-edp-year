import { api, esc } from './ui.js'
/** 서버가 준 내 정보. 화면은 이 값만 보고 그린다 */
export const S = { me: null, tab: 'home' }
export async function refresh() { S.me = await api('/me'); return S.me }
export const others = () => S.me.players.filter((p) => p.id !== S.me.id)

// ── 이름 표시: 닉네임이 있으면 닉네임을 크게, 실명은 작게 ──
const nickOf = (name) => S.me?.players.find((p) => p.name === name)?.nick || ''
/** 태그 없는 글자. toast 나 ask 처럼 알아서 거르는 곳에만 쓴다 */
export const plain = (name) => nickOf(name) || name
export const nameOf = (id) => plain(S.me.players.find((p) => p.id === id)?.name ?? '')
/** 문장 속: 닉네임만 */
export const call = (name) => esc(plain(name))
export const withReal = (nick, name) => (nick ? `${esc(nick)}<small class="rn">${esc(name)}</small>` : esc(name))
/** 이름표: 닉네임 + 작은 실명 */
export const full = (name) => withReal(nickOf(name), name)
/** 크게 쓰는 자리에서 긴 닉네임이 넘치지 않는 글자 크기 */
export const fit = (name, max, width) => `font-size:${Math.min(max, Math.floor(width / plain(name).length))}px`
