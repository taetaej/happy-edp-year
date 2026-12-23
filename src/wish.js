import { $, api, esc, run } from './ui.js'
import { S } from './state.js'
import { closeLayer, enter, layer } from './views.js'

// ── EDP 위시 신청서: 한 장에 하나씩, 넘길 때마다 저장 ──
let w = []
export function wish(n) {
  const Q = S.me.ask.wish, last = n === Q.length
  if (n === 0) w = Q.map((_, i) => S.me.wish?.[i] ?? '')
  show(n, Q, last)
}
function show(n, Q, last) {
  const [y, m, d] = S.me.today.split('-').map(Number)
  layer(`<div class="top"><button id="prev">${last ? '' : n ? '이전' : '닫기'}</button><b>${last ? '' : `${n + 1} / ${Q.length}`}</b></div>
<div class="slip" id="paper"><div class="cap"><b>EDP 위시 신청서</b><span>접수번호 2027-0${S.me.no}</span></div>${last
    ? `<dl>${Q.map((q, i) => `<dt>${q.label}</dt><dd>${esc(w[i] || '없음')}</dd>`).join('')}</dl><div style="height:140px"></div><div class="done">접수 완료<small>${y}.${m}.${d}</small></div>`
    : `<h2>${Q[n].label}</h2><p>${Q[n].help}</p><textarea id="w" rows="5" maxlength="500" aria-label="${Q[n].label}" placeholder="${Q[n].hold}">${esc(w[n])}</textarea><p class="err" id="err" role="alert"></p>`}</div>
<button class="go" id="next">${last ? '홈으로' : n === Q.length - 1 ? '접수하기' : '다음'}</button>`)
  const go = (k) => show(k, Q, k === Q.length)
  if (!last) $('w').oninput = (e) => { w[n] = e.target.value }
  $('prev').onclick = () => { if (last) return; n ? go(n - 1) : (closeLayer(), enter()) }
  $('next').onclick = (e) => {
    if (last) { closeLayer(); S.tab = 'home'; return enter() }
    if (!w[0].trim()) { $('err').textContent = '하나만이라도 적어주세요'; return $('w').focus() }
    run(e.currentTarget, async () => { S.me.wish = (await api('/me/wish', 'PUT', { wish: w })).wish; go(n + 1) })
  }
}
