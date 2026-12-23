import { $, api, ask, esc, run, toast, MISS } from './ui.js'
import { full, plain } from './state.js'
import { closeLayer, enter, layer } from './views.js'

// ── 운영 화면 (운영자 한 명만, 서버에서도 막는다). 짝은 여기서도 볼 수 없다 ──
export async function admin() {
  let d
  try { d = await api('/admin') } catch (e) { return toast(e.message) }
  const n = d.people.filter((p) => p.wish).length
  const step = {
    READY: `<h3>1. 공주 배정</h3><div class="slip"><p class="empty">위시를 쓴 사람 ${d.people.length}명 중 <b>${n}명</b>. 모두 쓰면 누를 수 있어요.</p><button class="go" id="act" style="margin-top:14px"${d.ready ? '' : ' disabled'}>배정 시작</button></div>`,
    ACTIVE: `<h3>2. 정체 공개</h3><div class="slip"><p class="empty">누르면 추리노트가 잠기고, 모두의 화면에 추억 모음과 정체 공개가 열려요.</p><button class="go" id="rev" style="margin-top:14px">공개 시작</button></div>`,
    REVEAL: `<h3>공개 중</h3><div class="slip"><p class="empty">모두의 홈에 추억 모음과 정체 공개가 열려 있어요.</p></div>`,
  }[d.phase]
  layer(`<div class="top"><button id="prev">닫기</button></div><div class="scroll"><h2>운영 화면</h2>${step}
<h3>New Year Party</h3><div class="slip"><label><b>시간</b><input type="text" id="pt" maxlength="60" value="${esc(d.party.time)}" placeholder="예: 오후 6시"></label><label style="display:block;margin-top:16px"><b>장소</b><input type="text" id="pp" maxlength="100" value="${esc(d.party.place)}" placeholder="예: 가게 이름, 역 이름"></label><label style="display:block;margin-top:16px"><b>안내</b> (안 써도 돼요)<textarea id="pm" rows="3" maxlength="300" placeholder="예: 지도 링크, 주차, 준비물">${esc(d.party.memo)}</textarea></label><button class="mini" id="psave" style="margin-top:16px">저장</button></div>
<h3>못 온 공주에게 한마디</h3><div class="slip"><label><b>이름</b><input type="text" id="an" maxlength="10" value="${esc(d.absent.name)}" placeholder="이름만 적어주세요" autocomplete="off"></label><label style="display:block;margin-top:16px"><b>메시지</b><textarea id="at" rows="2" maxlength="200">${esc(d.absent.text || MISS)}</textarea></label><button class="mini" id="asave" style="margin-top:16px">저장</button><p class="note" style="margin-top:12px">모두의 홈에 보여요. 이름을 비우면 사라져요.</p></div>
<h3>봉투에 쓰는 영어 이름</h3><div class="slip">${d.people.map((p) => `<label class="eng"><b>${esc(p.name)}</b><input type="text" data-en="${p.id}" maxlength="24" value="${esc(p.en)}" autocomplete="off" autocapitalize="words" spellcheck="false"></label>`).join('')}<button class="mini" id="esave" style="margin-top:16px">저장</button><p class="note" style="margin-top:12px">비우고 저장하면 자동 표기로 돌아가요.</p></div>
<h3>신청 현황</h3>${d.people.map((p) => `<div class="slip adm"><header><b>${full(p.name)}</b>${p.pin ? `<button class="plain" data-pin="${p.id}" data-name="${esc(p.name)}" style="font-size:15px">비번 초기화</button>` : ''}</header><ul>${[['비번', p.pin], ['위시', p.wish], ...(d.phase === 'READY' ? [] : [['봉투 확인', p.opened]]), ...(d.phase === 'READY' ? [] : [[`힌트 ${p.hints}/3`, p.hints === 3], ['추리노트', p.guess], [`관찰 일지 ${p.report}/5`, p.report === 5], ['편지', p.letter]]), ['조사', p.survey], ['사진', p.photo]].map(([t, y]) => `<li${y ? ' class="y"' : ''}>${t}</li>`).join('')}</ul></div>`).join('')}
<p class="note">색이 찬 항목이 끝난 거예요. 누가 누구를 챙기는지는 여기서도 볼 수 없어요.</p>
${d.canReset ? '<h3>테스트 기록 지우기</h3><div class="slip"><p class="empty">테스트한 내용을 모두 지워요. 친구가 한 명이라도 비번을 정하면 이 버튼은 사라져요.</p><button class="mini" id="reset" style="margin-top:14px">전체 초기화</button></div>' : ''}</div>`)
  $('prev').onclick = () => { closeLayer(); enter() }
  $('psave').onclick = (e) => run(e.currentTarget, async () => { await api('/admin/party', 'PUT', { time: $('pt').value, place: $('pp').value, memo: $('pm').value }); toast('모두의 화면에 반영했어요') })
  $('esave').onclick = (e) => run(e.currentTarget, async () => { await api('/admin/english', 'PUT', Object.fromEntries([...$('layer').querySelectorAll('[data-en]')].map((i) => [i.dataset.en, i.value]))); toast('봉투에 반영했어요') })
  $('asave').onclick = (e) => run(e.currentTarget, async () => { const { absent } = await api('/admin/absent', 'PUT', { name: $('an').value, text: $('at').value }); toast(absent.name ? '모두의 홈에 남겼어요' : '메시지를 내렸어요') })
  const phase = async (btn, to, q) => { if (await ask(q)) run(btn, async () => { await api('/admin/phase', 'POST', { to }); toast('시작했어요'); await admin() }) }
  if ($('act')) $('act').onclick = (e) => phase(e.currentTarget, 'ACTIVE', { title: '배정을 시작할까요?', text: '한 번 정해지면 되돌릴 수 없어요.', yes: '배정 시작' })
  if ($('rev')) $('rev').onclick = (e) => phase(e.currentTarget, 'REVEAL', { title: d.today < '2027-01-09' ? '아직 1월 9일이 아니에요' : '정체를 공개할까요?', text: '모두가 마니또를 볼 수 있게 되고, 되돌릴 수 없어요.', yes: '공개 시작' })
  $('layer').querySelectorAll('[data-pin]').forEach((b) => (b.onclick = async () => {
    if (await ask({ title: `${plain(b.dataset.name)} 님 비번을 지울까요?`, text: '쓴 내용은 그대로 있고, 다음에 들어올 때 새로 정해요.', yes: '지우기' })) run(b, async () => { await api('/admin/reset-pin', 'POST', { id: +b.dataset.pin }); toast('비번을 지웠어요'); await admin() })
  }))
  if ($('reset')) $('reset').onclick = async (e) => {
    const b = e.currentTarget
    if (await ask({ title: '전부 지울까요?', text: '모두의 비번, 위시, 짝, 사진이 사라지고 되돌릴 수 없어요. 지우려면 초기화라고 적어주세요.', yes: '지우기', type: '초기화' })) run(b, async () => { await api('/admin/reset-all', 'POST', { confirm: '초기화' }); dispatchEvent(new Event('edp-out')) })
  }
}
