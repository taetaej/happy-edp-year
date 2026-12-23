export const $ = (id) => document.getElementById(id)
/** 사람이 쓴 글은 화면에 넣기 전에 꼭 이걸 거친다 */
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
/** 주소는 누를 수 있게 */
export const rich = (t) => esc(t).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer" style="color:inherit">${u}</a>`)
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches
export const wait = (t) => new Promise((r) => setTimeout(r, calm ? 20 : t))

let onOut = () => {}
export const whenLoggedOut = (f) => (onOut = f)
export async function api(path, method = 'GET', data) {
  let r
  try {
    r = await fetch('/api' + path, { method, headers: data ? { 'Content-Type': 'application/json' } : {}, body: data ? JSON.stringify(data) : undefined })
  } catch {
    throw new Error('인터넷 연결을 확인해주세요')
  }
  const j = await r.json().catch(() => ({}))
  if (r.ok) return j
  if (r.status === 401 && !path.startsWith('/auth') && path !== '/me') onOut()
  throw Object.assign(new Error(j.error || '잠깐 문제가 생겼어요. 다시 해주세요'), { status: r.status })
}

let tt
export function toast(m) {
  $('toast').textContent = m
  $('toast').className = 'on'
  clearTimeout(tt)
  tt = setTimeout(() => ($('toast').className = ''), 2600)
}
/** 버튼을 두 번 눌러도 한 번만 보내고, 실패하면 이유를 알려 준다 */
export async function run(btn, f) {
  if (btn?.disabled) return
  if (btn) btn.disabled = true
  try { return await f() } catch (e) { toast(e.message) } finally { if (btn) btn.disabled = false }
}
export function ask({ title, text, yes, type }) {
  const d = $('dlg')
  d.innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p><form method="dialog">${type ? `<input type="text" id="typed" aria-label="${esc(type)} 입력" placeholder="${esc(type)}" autocomplete="off">` : ''}<button class="soft" value="no">취소</button><button class="go" value="yes">${esc(yes)}</button></form>`
  d.returnValue = 'no'
  d.showModal()
  return new Promise((r) => d.addEventListener('close', () => r(d.returnValue === 'yes' && (!type || $('typed').value.trim() === type)), { once: true }))
}

export const DOW = '일월화수목금토'
const utc = (d) => new Date(d + 'T00:00:00Z')
export const day = (d) => `${utc(d).getUTCMonth() + 1}월 ${utc(d).getUTCDate()}일`
export const dayw = (d) => `${day(d)} ${DOW[utc(d).getUTCDay()]}요일`
export const dday = (from, to) => {
  const n = Math.round((utc(to) - utc(from)) / 864e5)
  return n > 0 ? 'D-' + n : n ? 'D+' + -n : 'D-DAY'
}

export const envBack = (letter = '') => `<div class="back" aria-hidden="true"><div class="pane"></div><div class="flap"><svg viewBox="0 0 100 60" preserveAspectRatio="none"><path d="M0 0H100L53 37Q50 39 47 37Z" style="fill:var(--l3);stroke:var(--l2)" stroke-width=".4"/></svg></div><div class="letter">${letter}</div>
<svg style="z-index:2" viewBox="0 0 100 60" preserveAspectRatio="none"><path d="M0 0 50 34 0 60Z" style="fill:var(--l1)"/><path d="M100 0 50 34 100 60Z" style="fill:var(--l2)"/><path d="M0 60 46 28Q50 25.5 54 28L100 60Z" style="fill:var(--l3)"/></svg><div class="seal">EDP</div></div>`

/** 스티커를 꾹 눌러 여는 봉투. letter() 는 다 눌렀을 때 불러서, 그 전에는 이름이 화면 어디에도 없다 */
export const sealed = (msg) => `<button id="seal" aria-label="꾹 눌러 봉투 열기">${envBack()}<span id="ring"></span></button><div id="sealmsg" style="text-align:center;font-weight:800;font-size:19px">${msg}</div>`
export function bindSeal(letter, after) {
  const b = $('seal')
  let raf = 0, busy = false
  const stop = () => { cancelAnimationFrame(raf); b.style.setProperty('--p', '0%') }
  async function open() {
    if (busy) return
    busy = true
    try { b.querySelector('.letter').innerHTML = await letter() } catch (e) { busy = false; stop(); toast(e.message); return }
    b.classList.add('pop')
    await wait(620)
    b.classList.add('rise')
    await wait(500)
    if (b.isConnected) after($('sealmsg'))
  }
  b.addEventListener('pointerdown', () => {
    if (busy) return
    const t0 = performance.now()
    raf = requestAnimationFrame(function f(t) {
      const p = Math.min(1, Math.max(0, (t - t0) / 900))
      b.style.setProperty('--p', p * 100 + '%')
      if (p < 1) raf = requestAnimationFrame(f); else open()
    })
  })
  for (const e of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(e, () => busy || stop())
  b.addEventListener('contextmenu', (e) => e.preventDefault())
  b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open() } })
}

/** 화면 맨 아래 저작권 표시. 이름은 서버가 알려 준다 (코드에는 적지 않는다) */
export const credit = (name) => (name ? `© 2026 ${name}. All rights reserved.` : '')
export const MISS = '얼른 쾌차하자! 다음엔 꼭 같이 놀자'
