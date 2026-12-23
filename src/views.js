import { $, api, ask, bindSeal, day, dayw, dday, esc, rich, run, sealed, toast, credit, MISS } from './ui.js'
import { S, call, fit, full, nameOf, others, refresh } from './state.js'
import { filled, report, sheet } from './report.js'
import { wish } from './wish.js'
import { photo, survey } from './survey.js'
import { admin } from './admin.js'
import { album, reveal } from './reveal.js'
import { guide, party } from './info.js'

const app = $('app'), M = $('main'), V = $('view')

// ── 위에 덮는 화면 (위시, 조사, 추억 모음, 공개, 운영) ──
export function layer(html) {
  M.hidden = true
  app.classList.add('inside')
  $('layer').hidden = false
  $('layer').innerHTML = html
}
export function closeLayer(quiet) {
  $('layer').hidden = true
  $('layer').innerHTML = ''
  if (!quiet) M.hidden = false
}
export function enter() {
  app.classList.add('inside')
  M.hidden = false
  tab(S.tab)
}
export function leave() {
  app.classList.remove('inside')
  M.hidden = true
  V.innerHTML = ''
  S.tab = 'home'
  draft = null
}

let draft = null // 저장하기 전의 편지. 질문을 보내거나 다른 탭에 갔다 와도 남는다
const NAV = [
  ['home', '홈', 'M4 11 12 4l8 7v9H4z'],
  ['care', '나의 공주', 'M3 6h18v13H3zM3 7l9 7 9-7'],
  ['note', '추리노트', 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5 21 21'],
  ['me', '내 정보', 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c0-5 4-6 8-6s8 1 8 6'],
]
let turn = 0
export async function tab(t, keep) {
  S.tab = t
  const my = ++turn, y = keep ? V.scrollTop : 0
  $('nav').innerHTML = NAV.map(([k, l, d]) => `<button data-tab="${k}"${k === t ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>${l}</button>`).join('')
  try {
    const before = JSON.stringify(S.me)
    if (S.me) draw(VIEWS[t], null) // 갖고 있는 값으로 먼저 그리고
    await refresh()
    const data = await LOAD[t]?.()
    if (my !== turn) return
    // 달라진 게 없으면 다시 그리지 않는다 (그 사이 쓰기 시작한 글이 지워지지 않게)
    if (!data && before === JSON.stringify(S.me)) return
    draw(VIEWS[t], data)
    V.scrollTop = y
  } catch (e) {
    if (my !== turn || !S.me) return
    V.innerHTML = `<h2>불러오지 못했어요</h2><p class="sub">${esc(e.message)}</p><button class="go" id="again2" style="margin-top:20px">다시 불러오기</button>`
    $('again2').onclick = () => tab(t)
  }
}
// 탭마다 오른쪽 위에 놓는 보석 디저트
const ART = { care: '<i class="art cup"></i>', note: '<i class="art jelly"></i>', me: '<i class="art bow"></i>' }
function draw([html, bind], data) {
  const h = html(data)
  if (h === null) { V.innerHTML = ''; return }
  V.innerHTML = `${ART[S.tab] ?? ''}${h}${S.me ? `<p class="cr">${esc(credit(S.me.host))}</p>` : ''}`
  bind?.(data)
}
$('nav').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) tab(b.dataset.tab) })
// 다른 앱에 갔다 오면 홈은 새로 불러온다. 글을 쓰는 화면은 건드리지 않는다
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.me && S.tab === 'home' && !M.hidden) tab('home', true) })

const LOAD = {
  care: () => (S.me.phase !== 'READY' && S.me.opened ? api('/care') : null),
  note: () => api('/notes'),
}

const todo = (rows) => `<div class="slip todo snowy">${rows.map(([go, a, b, now], i) => `<button data-go="${go}"${now ? ' class="now"' : ''}><i class="gem" style="--g:${i % 8}"></i><b>${a}</b><em>${b}</em></button>`).join('')}</div>`
const arrow = '<svg viewBox="0 0 14 24" aria-hidden="true"><path d="M2 2l10 10L2 22"/></svg>'
const GO = { wish: () => wish(0), survey: () => survey(), photo: () => photo(), hints: () => tab('me').then(() => $('hintbox')?.scrollIntoView()), care: () => tab('care'), report: () => tab('care').then(() => $('reportbox')?.scrollIntoView()), letter: () => tab('care').then(() => $('letterbox')?.scrollIntoView()), note: () => tab('note'), album: () => album(), reveal: () => reveal(), admin: () => admin(), guide: () => guide(), party: () => party() }
const more = (m) => `<div class="slip todo" style="margin-top:26px"><button data-go="guide"><b>이용 가이드</b><em>일정별로 할 일</em></button><button data-go="party"><b>New Year Party</b><em>${m.party.time || m.party.place ? esc([m.party.time, m.party.place].filter(Boolean).join(', ')) : '시간과 장소 미정'}</em></button></div>`
// 이번에 함께하지 못하는 친구에게 남기는 말 (이름과 내용은 운영 화면에서 적는다)
const miss = (m) => (m.absent.name ? `<div class="slip miss"><i class="art bow"></i><b>${esc(m.absent.name)} 공주에게</b><p>${rich(m.absent.text || MISS)}</p></div>` : '')
const bindGo = () => V.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => GO[b.dataset.go]()))

const VIEWS = {
  home: [() => {
    const m = S.me, hintN = m.hints.filter(Boolean).length, closed = m.phase === 'REVEAL'
    const survey = ['survey', 'EDP 기억력 조사', m.surveyDone ? '제출했어요' : `${m.count.all}명 중 ${m.count.survey}명 제출`, !m.surveyDone]
    const pic = ['photo', '옛날 사진', m.photo ? '올렸어요' : '한 장 골라주세요', !m.photo]
    const hints = ['hints', '나에 대한 힌트', `${hintN} / 3`, hintN < 3]
    const top = `<h2>${call(m.name)} 님${m.nick ? ` <small class="rn">${esc(m.name)}</small>` : ''}</h2><div class="dday"><strong${dday(m.today, m.days.reveal).length > 4 ? ' class="long"' : ''}>${dday(m.today, m.days.reveal)}</strong><span>정체 공개<br>${dayw(m.days.reveal)}</span></div>`
    if (closed) return `${top}<button class="slip big snowy" data-go="album"><span><b>EDP 추억 모음</b>기억력 조사 결과와 옛날 사진</span>${arrow}</button><button class="slip big" data-go="reveal"><span><b>내 마니또는 누구였을까</b>한 명씩 봉투를 열어요</span>${arrow}</button>${miss(m)}${more(m)}`
    if (m.phase === 'READY') return `${top}${todo([['wish', '내 위시', m.wish?.[0] ? '접수 완료' : m.today <= m.days.wish ? `${day(m.days.wish)}까지` : '쓰러 가기', !m.wish?.[0]], survey, pic])}
<h3>나의 공주는 언제 정해져요?</h3><div class="slip"><p class="empty">${m.today <= m.days.wish ? `위시는 ${day(m.days.wish)}까지 써주세요. ` : ''}모두 쓰고 나면 정해져요. 지금 ${m.count.all}명 중 <b>${m.count.wish}명</b>이 썼어요.</p></div>${miss(m)}${more(m)}`
    const max = m.votes[0]?.n ?? 1
    return `${top}${todo([
      ['care', '나의 공주', !m.opened ? '봉투가 도착했어요' : m.newAnswers ? `답장 ${m.newAnswers}개 도착` : '확인했어요', !m.opened || m.newAnswers > 0],
      ...(m.opened ? [['report', '공주 관찰 일지', `${m.report} / 5`, m.report < 5], ['letter', '공주에게 편지', m.letter ? '저장했어요' : '1월 9일에 전해져요', !m.letter]] : []),
      ...(m.toAnswer ? [['note', '발신인 불명의 질문', `답장 ${m.toAnswer}개 남았어요`, true]] : []),
      ['note', '추리노트', m.guess ? '저장했어요' : m.hintsHere ? `힌트 ${m.hintsHere}개 도착` : `첫 힌트는 ${day(m.days.hints[0])}`, m.hintsHere > 0 && !m.guess],
      hints, survey, pic])}
<h3>지금 가장 의심받는 사람</h3><div class="slip">${m.votes.length ? m.votes.map((v) => `<div class="vote${v.n === max ? ' top' : ''}"><b>${full(v.name)}</b><i style="width:${(v.n / max) * 100}%"></i><b>${v.n}표</b></div>`).join('') : '<p class="empty">아직 아무도 의심받지 않았어요. 추리노트에서 첫 표를 던져보세요.</p>'}</div>${miss(m)}${more(m)}`
  }, bindGo],

  care: [(d) => {
    const m = S.me
    if (m.phase === 'READY') return `<h2>아직 정해지지<br>않았어요</h2><p class="sub">모두 위시를 쓰고 나면 여기에 봉투가 도착해요</p><div style="margin-top:28px">${todo([['wish', '내 위시', m.wish?.[0] ? '접수 완료' : m.today <= m.days.wish ? `${day(m.days.wish)}까지` : '쓰러 가기', !m.wish?.[0]]])}</div><p class="note">${m.count.all}명 중 ${m.count.wish}명이 위시를 썼어요.</p>`
    if (!m.opened) return `<h2>나의 공주가<br>정해졌어요</h2><p class="sub">주변에 보는 사람이 없는지 확인하세요</p>${sealed('EDP 스티커를 꾹 누르세요')}`
    if (!d) return null
    const left = d.max - d.asks.length
    return `<h2>나의 공주</h2><p class="sub">들키지 않게 몰래 챙겨주세요</p><div class="slip air snowy" style="margin-top:18px"><div class="who"><i>TO.</i><button id="peek" aria-label="누르고 있으면 이름이 보여요" style="${fit(d.name, 38, 230)}">${full(d.name)}</button></div></div>
<h3>EDP 위시 신청서</h3><div class="slip"><dl>${m.ask.wish.map((q, i) => `<dt>${q.label}</dt><dd>${rich(d.wish?.[i] || '없음')}</dd>`).join('')}</dl></div>
<h3>익명으로 물어보기</h3><div class="slip">${d.asks.map((q) => `<div class="qa"><p><b>${esc(q.body)}</b></p><p>${q.answer ? esc(q.answer) : d.canAsk ? '답장을 기다리고 있어요' : '답장이 없었어요'}</p></div>`).join('')}
${!d.canAsk ? (d.asks.length ? '' : '<p class="empty">질문을 보낼 수 있는 기간이 끝났어요</p>') : left > 0 ? `<div class="qa"><div class="chips">${['사이즈가 어떻게 돼요?', '이미 갖고 있는 건 뭐예요?', '무슨 색을 좋아해요?'].filter((q) => !d.asks.some((a) => a.body === q)).map((q) => `<button data-ask="${q}">${q}</button>`).join('')}</div><textarea id="draft" rows="2" maxlength="100" aria-label="질문 쓰기" placeholder="직접 써도 돼요"></textarea><div class="end"><span>${left}번 더 물어볼 수 있어요</span><button class="mini" id="send">보내기</button></div></div>` : '<p class="end">질문 3개를 모두 썼어요</p>'}</div>
<h3 id="reportbox">공주 관찰 일지</h3>${sheet(d.report)}${m.phase === 'REVEAL' ? (filled(d.report) ? '' : '<div class="slip"><p class="empty">관찰 일지를 안 썼어요</p></div>') : `<div class="slip" style="margin-top:12px"><p class="empty">온라인으로라도 열심히 관찰해서 키워드 3개와 이유, 닮은 영화와 노래를 적어주세요. 1월 9일에 봉투를 열기 직전, 모두에게 먼저 보여요.</p><button class="mini" id="rgo" style="margin-top:14px">${filled(d.report) ? '이어 쓰기' : '관찰 일지 쓰기'}</button></div>`}
<h3 id="letterbox">공주에게 편지</h3><div class="slip">${m.phase === 'REVEAL' ? `<p class="empty keep">${d.letter ? rich(d.letter) : '편지를 안 썼어요'}</p>` : `<textarea id="letter" rows="6" maxlength="500" aria-label="편지 쓰기" placeholder="왜 이 선물을 골랐는지, 전하고 싶은 말을 적어주세요">${esc(draft ?? d.letter ?? '')}</textarea><button class="mini" id="lsave" style="margin-top:16px">편지 저장</button>`}</div>
${m.phase === 'REVEAL' ? '' : '<p class="note">1월 9일 정체 공개 때 내 이름과 함께 모두에게 보여요. 그전까지는 나만 볼 수 있고, 몇 번이든 고칠 수 있어요.</p>'}`
  }, (d) => {
    bindGo()
    if ($('seal')) bindSeal(async () => {
      const d = await api('/care/open', 'POST')
      return `<span>당신의 공주</span><b style="${fit(d.name, 44, 290)}">${full(d.name)}</b>`
    }, (el) => { S.me.opened = true; el.innerHTML = '<button class="go" id="seen">위시 보러 가기</button>'; $('seen').onclick = () => tab('care') })
    const p = $('peek')
    if (p) {
      const see = (on) => () => p.classList.toggle('see', on)
      p.onpointerdown = p.onkeydown = see(true)
      p.onpointerup = p.onpointercancel = p.onpointerleave = p.onkeyup = p.onblur = see(false)
      p.oncontextmenu = (e) => e.preventDefault()
    }
    if ($('rgo')) $('rgo').onclick = () => report(d.report)
    if ($('letter')) {
      $('letter').oninput = (e) => { draft = e.target.value }
      $('lsave').onclick = (e) => run(e.currentTarget, async () => {
        const text = $('letter').value, r = await api('/care/letter', 'PUT', { text })
        if (draft === text) draft = null
        S.me.letter = !!r.letter
        toast(r.letter ? '편지를 저장했어요' : '편지를 비웠어요')
      })
    }
    V.querySelectorAll('[data-ask]').forEach((b) => (b.onclick = () => { $('draft').value = b.dataset.ask }))
    if ($('send')) $('send').onclick = (e) => {
      const text = $('draft').value.trim()
      if (!text) return $('draft').focus()
      run(e.currentTarget, async () => { await api('/care/ask', 'POST', { text }); toast('익명으로 보냈어요'); await tab('care', true) })
    }
  }],

  note: [(d) => {
    if (!d) return null
    const m = S.me, g = m.guess ?? { suspect: null, conf: 50, why: '', to: '' }, open = m.phase === 'ACTIVE'
    return `<h2>이 편지,<br>누가 보냈을까?</h2><h3>도착한 힌트</h3>
${d.hints.map((h, i) => `<div class="slip hint${h.open && h.text ? '' : ' yet'}"><strong>HINT<small>${i + 1}</small></strong><span>${h.open && h.text ? esc(h.text) : h.open ? '아직 쓰고 있나 봐요' : dayw(h.day) + '에 도착해요'}</span></div>`).join('')}
${d.asks.length ? `<h3>발신인 불명의 질문</h3><div class="slip">${d.asks.map((q) => `<div class="qa"><b>${esc(q.body)}</b>${q.answer ? `<p style="margin-top:6px">${esc(q.answer)}</p>` : `<textarea rows="1" maxlength="100" aria-label="답장 쓰기" placeholder="답장 쓰기" id="a${q.id}"></textarea><div class="end"><span>누가 물었는지는 비밀</span><button class="mini" data-answer="${q.id}">답장하기</button></div>`}</div>`).join('')}</div>` : ''}
${m.phase === 'READY' ? '<p class="note">나의 공주가 정해지면 추리를 시작할 수 있어요.</p>' : `<h3>내 마니또는 이 사람!</h3><div class="sus">${others().map((p) => `<button data-sus="${p.id}" aria-pressed="${g.suspect === p.id}"${open ? '' : ' disabled'}><span><small>No.${p.no}</small><i class="gem" style="--g:${(p.no - 1) % 8}"></i><b style="${fit(p.name, 19, 160)}">${full(p.name)}</b></span><u>너지?</u></button>`).join('')}</div>
<h3>얼마나 확신해요?</h3><div class="slip"><div class="conf"><span id="feel">${feel(g.conf)}</span><output id="cv">${g.conf}%</output></div><input type="range" id="conf" min="0" max="100" step="5" value="${g.conf}" aria-label="확신도"${open ? '' : ' disabled'}>
<textarea id="why" rows="2" maxlength="100" aria-label="지목한 이유" placeholder="왜 그렇게 생각했어요?"${open ? '' : ' disabled'}>${esc(g.why)}</textarea><textarea id="to" rows="2" maxlength="100" aria-label="내 마니또에게 한마디" placeholder="내 마니또에게 한마디"${open ? '' : ' disabled'}>${esc(g.to)}</textarea></div>
${open ? `<button class="go" id="save" style="margin-top:16px">추리노트 저장</button><p class="note">1월 9일 전까지 몇 번이든 바꿀 수 있어요. 고른 사람은 현황판에 표 수로만 보여요.</p>` : '<p class="note">추리노트가 잠겼어요.</p>'}`}`
  }, () => {
    const g = { suspect: S.me.guess?.suspect ?? null }
    V.querySelectorAll('[data-sus]').forEach((b) => (b.onclick = () => {
      g.suspect = +b.dataset.sus
      for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b)
    }))
    if ($('conf')) $('conf').oninput = (e) => { $('cv').textContent = e.target.value + '%'; $('feel').textContent = feel(+e.target.value) }
    if ($('save')) $('save').onclick = (e) => run(e.currentTarget, async () => {
      S.me.guess = (await api('/me/guess', 'PUT', { suspect: g.suspect, conf: +$('conf').value, why: $('why').value, to: $('to').value })).guess
      toast(`${nameOf(g.suspect)} 님을 의심하고 있어요`)
    })
    V.querySelectorAll('[data-answer]').forEach((b) => (b.onclick = () => {
      const t = $('a' + b.dataset.answer), text = t.value.trim()
      if (!text) return t.focus()
      run(b, async () => {
        await api(`/notes/${b.dataset.answer}/answer`, 'POST', { text })
        // 쓰고 있던 다른 글이 날아가지 않게 이 칸만 바꾼다
        t.nextElementSibling.remove()
        t.outerHTML = `<p style="margin-top:6px">${esc(text)}</p>`
        toast('답장을 보냈어요')
      })
    }))
  }],

  me: [() => {
    const m = S.me, over = m.phase === 'REVEAL'
    return `<h2>내 정보</h2>${m.admin ? `<button class="slip big" data-go="admin"><span><b>운영 화면</b>신청 현황, 배정, 공개</span>${arrow}</button>` : ''}
<h3>닉네임</h3><div class="slip"><input type="text" id="nick2" maxlength="10" aria-label="닉네임" value="${esc(m.nick)}" placeholder="10자까지" autocomplete="off"><div class="end"><span>비워두면 이름으로 보여요</span><button class="mini" id="nsave">저장</button></div></div>
<h3>EDP 위시 신청서</h3><div class="slip"><dl>${m.ask.wish.map((q, i) => `<dt>${q.label}</dt><dd>${rich(m.wish?.[i] || '아직 안 썼어요')}</dd>`).join('')}</dl><button class="mini" data-go="wish" style="margin-top:16px">${m.wish?.[0] ? '고치기' : '쓰러 가기'}</button></div>
${m.phase === 'READY' ? '' : `<h3 id="hintbox">나에 대한 힌트 쓰기</h3><div class="slip">${m.days.hints.map((d, i) => {
      const lock = over || (d <= m.today && !!m.hints[i])
      return `<label style="display:block;margin-top:${i ? 18 : 0}px"><b>힌트 ${i + 1}</b> · ${lock ? '이미 열렸어요' : d <= m.today ? '쓰면 바로 열려요' : day(d) + '에 열려요'}<input type="text" id="h${i}" maxlength="80" value="${esc(m.hints[i])}" placeholder="${['가벼운 것부터', '조금 더 가까이', '거의 정답!'][i]}"${lock ? ' disabled' : ''}></label>`
    }).join('')}${over ? '' : '<button class="mini" id="hsave" style="margin-top:18px">힌트 저장</button>'}</div>
<p class="note">힌트는 나의 공주에게 이름 없이 보여요. 열린 뒤에는 고칠 수 없어요.</p>`}<button class="plain" id="out">나가기</button>`
  }, () => {
    bindGo()
    $('nsave').onclick = (e) => run(e.currentTarget, async () => {
      const { nick } = await api('/me/nick', 'PUT', { nick: $('nick2').value })
      S.me.nick = nick || null
      S.me.players.find((p) => p.id === S.me.id).nick = S.me.nick
      toast(nick ? `이제 ${nick} 님이에요` : '이름으로 보여요')
    })
    if ($('hsave')) $('hsave').onclick = (e) => run(e.currentTarget, async () => {
      S.me.hints = (await api('/me/hints', 'PUT', { hints: [0, 1, 2].map((i) => $('h' + i).value) })).hints
      toast('힌트를 저장했어요')
    })
    $('out').onclick = async () => {
      if (!(await ask({ title: '나갈까요?', text: '다시 들어올 때 비밀번호 4자리가 필요해요.', yes: '나가기' }))) return
      run(null, async () => { await api('/auth/logout', 'POST'); dispatchEvent(new Event('edp-out')) })
    }
  }],
}
const feel = (n) => (n >= 90 ? '이건 무조건이에요' : n >= 60 ? '거의 확실해요' : n >= 30 ? '반반이에요' : '그냥 찍었어요')
