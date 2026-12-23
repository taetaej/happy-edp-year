import { $, api, bindSeal, esc, rich, sealed, toast } from './ui.js'
import { closeLayer, enter, layer } from './views.js'

const home = () => { closeLayer(); enter() }
let D
const load = async () => { try { return (D ??= await api('/reveal')) } catch (e) { toast(e.message) } }

// ── EDP 추억 모음: 질문 하나에 한 장, 사이사이에 옛날 사진 ──
export async function album() {
  if (!(await load())) return
  const pages = []
  const pics = [...D.photos]
  D.survey.forEach((s, i) => { pages.push({ s, i }); if (pics.length) pages.push({ p: pics.shift() }) })
  pics.forEach((p) => pages.push({ p }))
  show(0)
  function show(n) {
    const { s, i, p } = pages[n], last = n === pages.length - 1
    layer(`<div class="top"><button id="close">닫기</button><b>${n + 1} / ${pages.length}</b></div><div class="scroll">${p
      ? `<h2>그때 그 사진</h2><figure class="post"><img src="/api/photo/${p.id}" alt="옛날 사진"><figcaption><span>누가 올렸을까?</span><button class="tape">${esc(p.name)}</button></figcaption></figure>`
      : `<h2>${s.q}</h2>${s.kind === 'pick' ? votes(s.votes) : memos(s, i)}`}</div>
<div class="foot">${n ? '<button class="soft" id="prev">이전</button>' : ''}<button class="go" id="next">${last ? '마니또 공개하러 가기' : '다음'}</button></div>`)
    $('close').onclick = home
    if (n) $('prev').onclick = () => show(n - 1)
    $('next').onclick = () => (last ? reveal() : show(n + 1))
    const tapes = [...$('layer').querySelectorAll('.tape')]
    tapes.forEach((t) => (t.onclick = () => t.classList.toggle('off')))
    if ($('all')) $('all').onclick = () => { const on = tapes.some((t) => !t.classList.contains('off')); tapes.forEach((t) => t.classList.toggle('off', on)); $('all').textContent = on ? '이름 모두 가리기' : '이름 모두 보기' }
  }
}
const votes = (v) => (v.length ? `<div class="slip">${v.map((x) => `<div class="vote${x.n === v[0].n ? ' top' : ''}"><b>${esc(x.name)}</b><i style="width:${(x.n / v[0].n) * 100}%"></i><b>${x.n}표</b></div>`).join('')}</div>` : '<div class="slip"><p class="empty">아무도 답하지 않았어요</p></div>')
const memos = (s) => (!s.answers.length ? '<div class="slip"><p class="empty">아무도 답하지 않았어요</p></div>'
  : `${s.answers.map((a) => `<div class="slip memo"><p>${esc(a.text)}</p><button class="tape" aria-label="이름 보기">${esc(a.name)}</button></div>`).join('')}<button class="plain" id="all" style="margin-top:14px">이름 모두 보기</button>`)

// ── 정체 공개: 밝혀진 마니또가 다음 주인공. 한 바퀴 돌면 끝 ──
export async function reveal() {
  if (!(await load())) return
  const P = D.people, by = (id) => P.find((p) => p.id === id), done = []
  const hit = (p) => p.guess?.suspect === p.santa
  layer(`<div class="top"><button id="close">닫기</button></div><div class="scroll"><h2>누구부터<br>열어볼까요?</h2><div class="picks">${P.map((p) => `<button data-p="${p.id}" style="background:#fff">${esc(p.name)}</button>`).join('')}</div><p class="note">밝혀진 마니또가 다음 주인공이 돼요.</p></div><button class="go" id="any">아무나 골라주세요</button>`)
  $('close').onclick = home
  $('layer').querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => guess(by(+b.dataset.p))))
  $('any').onclick = () => guess(P[Math.floor(Math.random() * P.length)])

  const top = () => `<div class="top"><button id="close">닫기</button><b>${done.length + 1} / ${P.length}</b></div>`
  function guess(p) {
    const g = p.guess
    layer(`${top()}<div class="scroll"><h2 class="hero">${esc(p.name)}</h2>
${g ? `<h3>${esc(p.name)} 님의 추리</h3><div class="slip air"><div class="conf"><b style="font-size:26px">${esc(by(g.suspect)?.name)}</b><output>${g.conf}%</output></div>${g.why ? `<p style="margin:10px 0 0">${esc(g.why)}</p>` : ''}</div>${g.to ? `<h3>내 마니또에게</h3><div class="slip"><p class="empty">${esc(g.to)}</p></div>` : ''}` : '<div class="slip"><p class="empty">추리노트를 안 썼어요. 지금 말로 한 명을 골라보세요!</p></div>'}
${p.asks.length ? `<h3>받았던 질문</h3><div class="slip">${p.asks.map((a) => `<div class="qa"><p><b>${esc(a.body)}</b></p><p>${esc(a.answer || '답장 안 함')}</p></div>`).join('')}</div>` : ''}</div><button class="go" id="next">봉투 열기</button>`)
    $('close').onclick = home
    $('next').onclick = () => open(p)
  }
  function open(p) {
    const s = by(p.santa)
    layer(`${top()}<div class="scroll"><h2>${esc(p.name)} 님의<br>마니또는</h2>${sealed('EDP 스티커를 꾹 누르세요')}</div>`)
    $('close').onclick = home
    bindSeal(() => `<span style="font:400 19px/1 Anton,Impact,sans-serif;color:var(--red)">FROM.</span><b>${esc(s.name)}</b>`, (el) => {
      done.push(p)
      const end = done.length === P.length
      el.innerHTML = `<p class="verdict">${p.guess ? (hit(p) ? '추리 성공!' : `${esc(s.name)} 님, 완벽하게 숨었어요`) : '드디어 밝혀졌어요'}</p>${p.letter ? `<div class="slip mail"><i>TO. ${esc(p.name)}</i><p>${rich(p.letter)}</p><i>FROM. ${esc(s.name)}</i></div>` : ''}<button class="go" id="next">${end ? '결과 보기' : `다음은 ${esc(s.name)} 님`}</button>`
      $('next').onclick = () => (end ? finish() : guess(s))
    })
  }
  function finish() {
    const good = P.filter(hit), hid = P.filter((p) => !hit(p)).map((p) => by(p.santa))
    const list = (a) => (a.length ? a.map((p) => esc(p.name)).join(', ') : '아무도 없어요')
    layer(`<div class="top"><button id="close">닫기</button></div><div class="scroll"><h2 class="hero" style="font:400 68px/1.02 Anton,Impact,sans-serif">HAPPY<br>EDP YEAR</h2>
<h3>마니또를 맞힌 사람</h3><div class="slip"><b>${list(good)}</b></div><h3>끝까지 안 들킨 마니또</h3><div class="slip"><b>${list(hid)}</b></div>
<h3>누가 누구를 챙겼을까</h3><div class="slip rows">${done.map((p) => `<div><b>${esc(by(p.santa).name)}</b><span>${esc(p.name)} 님을 챙겼어요</span></div>`).join('')}</div></div><button class="go" id="next">홈으로</button>`)
    $('close').onclick = $('next').onclick = home
  }
}
