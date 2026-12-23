import { $, api, esc, run, toast } from './ui.js'
import { S, others } from './state.js'
import { closeLayer, enter, layer } from './views.js'

const home = () => { closeLayer(); enter() }

// ── EDP 기억력 조사: 넘길 때마다 저장 ──
export function survey() {
  const Q = S.me.ask.survey
  const v = { a: Q.map((_, i) => S.me.survey?.a?.[i] ?? null), secret: !!S.me.survey?.secret }
  const firstEmpty = v.a.findIndex((x) => x === null || x === '')
  show(firstEmpty > 0 ? firstEmpty : 0)
  function show(n) {
    const q = Q[n], last = n === Q.length - 1
    layer(`<div class="top"><button id="prev">${n ? '이전' : '닫기'}</button><b>${n + 1} / ${Q.length}</b></div>
<div class="slip" id="paper"><div class="cap"><b>EDP 기억력 조사</b><span>1월 9일에 다같이 열어요</span></div><h2>${q.q}</h2><p>${q.kind === 'pick' ? '한 명만 골라주세요' : '생각나는 대로 짧게 써도 돼요'}</p>
${q.kind === 'pick' ? `<div class="picks">${others().map((p) => `<button data-p="${p.id}" aria-pressed="${v.a[n] === p.id}">${esc(p.name)}</button>`).join('')}</div>` : `<textarea id="w" rows="3" maxlength="120" aria-label="${q.q}">${esc(v.a[n] ?? '')}</textarea>`}
${q.secret ? `<label class="check"><input type="checkbox" id="sec"${v.secret ? ' checked' : ''}><span><b>끝까지 익명으로</b><br>한 명이라도 고르면 이 질문은 모두의 이름을 숨겨요</span></label>` : ''}</div>
<button class="go" id="next">${last ? '제출하기' : '다음'}</button>`)
    if ($('w')) $('w').oninput = (e) => { v.a[n] = e.target.value }
    if ($('sec')) $('sec').onchange = (e) => { v.secret = e.target.checked }
    $('layer').querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => {
      v.a[n] = +b.dataset.p
      for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b)
    }))
    const put = async () => { const r = await api('/me/survey', 'PUT', v); S.me.survey = r.survey; return r.done }
    $('prev').onclick = (e) => run(e.currentTarget, async () => { await put(); n ? show(n - 1) : home() })
    $('next').onclick = (e) => run(e.currentTarget, async () => {
      const done = await put()
      if (!last) return show(n + 1)
      const miss = v.a.findIndex((x) => x === null || (typeof x === 'string' && !x.trim()))
      if (!done && miss >= 0) { toast(`${miss + 1}번 답이 비어 있어요`); return show(miss) }
      toast('제출했어요')
      home()
    })
  }
}

// ── 옛날 사진: 휴대폰에서 줄여서 올린다. 다시 그리면서 위치 정보도 사라진다 ──
async function shrink(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode().catch(() => { throw new Error('이 사진은 열 수 없어요. 다른 사진을 골라주세요') })
    for (const [side, quality] of [[1400, 0.82], [1200, 0.75], [900, 0.7], [700, 0.6]]) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k))
      const x = c.getContext('2d')
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height)
      x.drawImage(img, 0, 0, c.width, c.height)
      const d = c.toDataURL('image/jpeg', quality)
      if (d.length < 1_100_000) return d
    }
    throw new Error('사진이 너무 커요. 다른 사진을 골라주세요')
  } finally { URL.revokeObjectURL(url) }
}
export function photo(v = Date.now()) {
  const has = S.me.photo
  layer(`<div class="top"><button id="prev">닫기</button></div><div class="scroll"><h2>옛날 사진 한 장</h2>
${has ? `<figure class="post"><img src="/api/photo/${S.me.id}?${v}" alt="내가 올린 옛날 사진"><figcaption>FROM. ${esc(S.me.name)}<button class="plain" id="del">지우기</button></figcaption></figure>` : '<div class="slip"><p class="empty">우리가 같이 나온 사진이면 제일 좋아요. 1월 9일까지는 나만 볼 수 있어요.</p></div>'}</div>
<label class="go file">${has ? '다른 사진으로 바꾸기' : '사진 고르기'}<input type="file" id="f" accept="image/*"></label>`)
  $('prev').onclick = home
  $('f').onchange = (e) => {
    const file = e.target.files[0]
    if (!file) return
    toast('사진을 올리고 있어요')
    run(e.target, async () => { await api('/me/photo', 'PUT', { photo: await shrink(file) }); S.me.photo = true; toast('사진을 올렸어요'); photo() })
  }
  if ($('del')) $('del').onclick = (e) => run(e.currentTarget, async () => { await api('/me/photo', 'DELETE'); S.me.photo = false; toast('사진을 지웠어요'); photo() })
}
