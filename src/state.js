import { api } from './ui.js'
/** 서버가 준 내 정보. 화면은 이 값만 보고 그린다 */
export const S = { me: null, tab: 'home' }
export async function refresh() { S.me = await api('/me'); return S.me }
export const nameOf = (id) => S.me.players.find((p) => p.id === id)?.name ?? ''
export const others = () => S.me.players.filter((p) => p.id !== S.me.id)
