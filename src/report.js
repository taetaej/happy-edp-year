import { $, api, esc, run, toast } from './ui.js'
import { closeLayer, enter, layer } from './views.js'

// ── 마니띠 관찰 일지: 키워드 3개, 영화, 노래와 그 이유. 넘길 때마다 저장 ──
const Q = [
  ...[1, 2, 3].map((n) => ({ q: `이 친구를 설명하는<br>키워드 ${n}`, label: '키워드', max: 12, hold: ['예: 새벽형인간', '예: 떡볶이러버', '예: 웃음버튼'][n - 1], why: '어떤 모습을 보고 골랐어요?' })),
  { q: '이 사람이<br>영화라면?', label: '영화', max: 40, hold: '영화나 드라마 제목', why: '왜 이 영화예요?' },
  { q: '이 사람이<br>노래라면?', label: '노래', max: 40, hold: '노래 제목, 가수', why: '왜 이 노래예요?' },
]
export function report(saved) {
  const v = Q.map((_, i) => ({ t: saved?.[i]?.t ?? '', why: saved?.[i]?.why ?? '' }))
  const first = v.findIndex((x) => !x.t)
  show(first > 0 ? first : 0)
  function show(n) {
    const q = Q[n], last = n === Q.length - 1
    layer(`<div class="top"><button id="prev">${n ? '이전' : '닫기'}</button><b>${n + 1} / ${Q.length}</b></div>
<div class="slip" id="paper"><div class="cap"><b>마니띠 관찰 일지</b><span>1월 9일에 다같이 열어요</span></div><h2>${q.q}</h2><p>카톡 프로필, 인스타, 단톡방 말투까지 살펴보세요</p>
<input type="text" id="t" maxlength="${q.max}" aria-label="${q.label}" placeholder="${q.hold}" value="${esc(v[n].t)}" autocomplete="off"><h3>이유</h3><textarea id="w" rows="3" maxlength="100" aria-label="이유" placeholder="${q.why}">${esc(v[n].why)}</textarea></div>
<button class="go" id="next">${last ? '저장하기' : '다음'}</button>`)
    $('t').oninput = (e) => { v[n].t = e.target.value }
    $('w').oninput = (e) => { v[n].why = e.target.value }
    const put = () => api('/care/report', 'PUT', { report: v })
    const home = () => { closeLayer(); enter() }
    $('prev').onclick = (e) => run(e.currentTarget, async () => { await put(); n ? show(n - 1) : home() })
    $('next').onclick = (e) => run(e.currentTarget, async () => {
      await put()
      if (!last) return show(n + 1)
      const left = v.filter((x) => !x.t.trim()).length
      toast(left ? `저장했어요. 빈칸이 ${left}개 있어요` : '관찰 일지를 저장했어요')
      home()
    })
  }
}
export const filled = (r) => (r ?? []).filter((x) => x.t).length
export const hashes = (r) => (r ?? []).slice(0, 3).filter((x) => x.t).map((x) => '#' + esc(x.t)).join(' ')
/** 다 쓴 일지를 보여 주는 카드 */
export const sheet = (r) => (r ?? []).map((x, i) => (x.t ? `<div class="slip seen">${i > 2 ? `<i>${Q[i].label}라면</i>` : ''}<b>${i > 2 ? '' : '#'}${esc(x.t)}</b>${x.why ? `<p>${esc(x.why)}</p>` : ''}</div>` : '')).join('')
