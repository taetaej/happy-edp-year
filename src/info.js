import { $, day, dayw, rich } from './ui.js'
import { S, call } from './state.js'
import { closeLayer, enter, layer } from './views.js'

const page = (html) => {
  layer(`<div class="top"><button id="prev">닫기</button></div><div class="scroll">${html}</div><button class="go" id="next">홈으로</button>`)
  $('prev').onclick = $('next').onclick = () => { closeLayer(); enter() }
}

// ── 이용 가이드: 일정 순서대로 할 일. 지금 단계에 표시가 붙는다 ──
export function guide() {
  const m = S.me, h = m.days.hints
  const now = m.phase === 'REVEAL' || m.today >= m.days.reveal ? 3 : m.phase === 'READY' ? 0 : m.today < h[0] ? 1 : 2
  const steps = [
    [`${day(m.days.wish)}까지`, '위시 쓰기', ['받고 싶은 선물을 <b>위시 신청서</b>에 써요', '<b>EDP 기억력 조사</b> 6문항에 답해요', '같이 볼 <b>옛날 사진</b>을 한 장 올려요']],
    ['모두 위시를 쓰면', '챙길 사람 확인', ['봉투를 열어 <b>내가 챙길 사람</b>과 위시를 봐요', `궁금한 건 <b>익명 질문</b> 3개까지, ${day(m.days.last)}까지 보내요`, '<b>나에 대한 힌트</b> 3개를 써요', '몰래 관찰해서 <b>관찰 일지</b>를 써요. 키워드 3개, 닮은 영화와 노래예요', '선물을 고르고 <b>편지</b>를 써요']],
    [h.map((d) => day(d).replace('월 ', '/').replace('일', '')).join(', '), '내 마니또 추리', ['그날마다 내 마니또가 쓴 <b>힌트</b>가 하나씩 열려요', '받은 익명 질문에 답장해요', '<b>추리노트</b>에 의심 가는 사람을 골라요. 몇 번이든 바꿀 수 있어요']],
    [dayw(m.days.reveal), '정체 공개', ['<b>New Year Party</b>에서 만나요. 선물을 꼭 챙겨 오세요', '기억력 조사 결과와 옛날 사진을 같이 봐요', '관찰 일지를 먼저 보고 봉투를 열면 마니또와 편지가 나와요']],
  ]
  page(`<h2>이용 가이드</h2>${steps.map(([when, title, list], i) => `<section class="slip step${i === now ? ' now' : ''}"><header><span>${when}</span>${i === now ? '<em>지금</em>' : ''}</header><h3>${title}</h3><ul>${list.map((t) => `<li>${t}</li>`).join('')}</ul></section>`).join('')}
<h3>꼭 지켜주세요</h3><div class="slip"><p class="empty">내가 누구를 챙기는지는 ${day(m.days.reveal)}까지 비밀이에요. 비밀번호를 잊었으면 ${call(m.host)} 님에게 말해주세요.</p></div>`)
}

// ── New Year Party: 시간과 장소는 운영 화면에서 적는다 ──
export function party() {
  const { party: p, days } = S.me
  const row = (label, v) => `<dt>${label}</dt><dd${v ? '' : ' class="tbd"'}>${v ? rich(v) : '곧 알려드릴게요'}</dd>`
  page(`<h2 class="hero" style="font:400 clamp(58px,18cqw,80px)/1.02 Anton,Impact,sans-serif">NEW YEAR<br>PARTY</h2>
<div class="slip air snowy" style="margin-top:28px"><dl class="party"><dt>날짜</dt><dd>${dayw(days.reveal)}</dd>${row('시간', p.time)}${row('장소', p.place)}${p.memo ? row('안내', p.memo) : ''}</dl></div>
<p class="note">이날 다같이 모여서 마니또 정체를 공개해요. 준비한 선물을 가져와 주세요.</p>`)
}
