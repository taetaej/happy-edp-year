import { $, api, dday, envBack, esc, toast, wait, whenLoggedOut, credit } from './ui.js'
import { S, call, refresh, withReal } from './state.js'
import { askNick } from './nick.js'
import { snow } from './snow.js'
import { closeLayer, enter, leave } from './views.js'
import { wish } from './wish.js'

// ── 봉투 고르기 → 비밀번호 → 편지 ──
const app = $('app'), stack = $('stack')
let people = [], envs = [], sel = -1, pin = '', first = '', busy = false, run = 0

$('pad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '지우기'].map((k) => (k === '' ? '<span></span>' : `<button data-k="${k}"${k === '지우기' ? ' class="t"' : ''}>${k}</button>`)).join('')

const move = (e, y) => (e.style.transform = `translateY(${y}px)`)
function lay() {
  const H = app.clientHeight, W = app.clientWidth, h = Math.round((W - 28) * 0.56)
  app.style.setProperty('--h', h + 'px')
  const y0 = $('head').offsetHeight + 54, gap = Math.max(46, Math.min(68, (H - y0 - h * 0.62) / Math.max(1, envs.length - 1)))
  envs.forEach((e, i) => move(e, sel < 0 ? y0 + gap * i : i === sel ? 102 : H + 80 + i * 8))
  $('head').style.transform = sel < 0 ? '' : 'translateY(-110%)'
  $('head').style.opacity = sel < 0 ? 1 : 0
  $('pin').style.bottom = Math.max(6, (H - 102 - h - $('pin').offsetHeight) / 2) + 'px'
}
function dots() {
  ;[...$('dots').children].forEach((d, i) => (d.className = i < pin.length ? 'f' : ''))
  $('dots').setAttribute('aria-label', pin.length + '자리 입력됨')
}
function say(title, text, bad) { $('pint').textContent = title; $('pinp').textContent = text; $('pinp').className = bad ? 'bad' : '' }
const askPin = () => (people[sel].hasPin ? say('비밀번호 4자리', '처음에 정한 숫자를 눌러주세요') : say('비밀번호를 정해주세요', '숫자 4자리, 까먹지 않을 걸로요'))

function pick(i) {
  if (busy || sel >= 0) return
  sel = i; pin = first = ''
  dots(); askPin()
  envs[i].classList.add('on')
  app.classList.add('pinning')
  envs.forEach((e, j) => (e.inert = j !== i))
  lay()
}
function reset() {
  run++
  const o = sel
  sel = -1; pin = first = ''; busy = false
  app.classList.remove('pinning')
  envs.forEach((e) => { e.className = 'env'; e.inert = false })
  $('sheet').className = ''; $('sheet').style.cssText = ''
  dots(); lay()
  if (o >= 0) envs[o]?.querySelector('.face').focus({ preventScroll: true })
}
function wrong(m) {
  pin = first = ''
  busy = false
  dots()
  $('dots').className = 'no'
  setTimeout(() => ($('dots').className = ''), 400)
  say($('pint').textContent, m, true)
}
async function key(k) {
  if (busy || sel < 0) return
  if (k === '지우기') pin = pin.slice(0, -1)
  else if (pin.length < 4) pin += k
  dots()
  if (pin.length < 4) return
  const p = people[sel]
  if (!p.hasPin && !first) {
    busy = true
    await wait(180)
    if (sel < 0) return
    first = pin; pin = ''; busy = false
    dots(); say('한 번 더 눌러주세요', '같은 숫자 4자리예요')
    return
  }
  if (!p.hasPin && first !== pin) { wrong('두 번이 달라요. 처음부터 다시 정해주세요'); $('pint').textContent = '비밀번호를 정해주세요'; return }
  busy = true
  const me = run, fresh = !p.hasPin
  try {
    await api(p.hasPin ? '/auth/login' : '/auth/setup', 'POST', { id: p.id, pin })
    p.hasPin = true
    await refresh()
  } catch (e) {
    if (e.status === 409) { p.hasPin = true; askPin() }
    return wrong(e.message)
  }
  if (me !== run) return
  if (fresh && !S.me.nick) {
    await askNick()
    p.nick = S.me.nick
    envs[sel].querySelector('.to').outerHTML = label(p)
  }
  openLetter()
}
const LETTER = {
  READY: ['누군가 몰래 당신을 챙기게 될 거예요. 그게 누구인지는 1월 9일에 밝혀져요.'],
  ACTIVE: ['누군가 벌써 당신을 몰래 챙기고 있어요. 1월 9일 전에 누구인지 맞혀보세요.'],
  REVEAL: ['그동안 당신을 몰래 챙긴 사람이 누구였는지, 이제 열어볼 시간이에요.'],
}
async function openLetter() {
  const me = ++run, e = envs[sel], H = app.clientHeight, h = parseInt(app.style.getPropertyValue('--h'))
  const on = () => me === run
  await wait(200); if (!on()) return
  app.classList.remove('pinning')
  const y = Math.round(H * 0.52)
  move(e, y); await wait(420); if (!on()) return
  e.classList.add('flip'); await wait(700); if (!on()) return
  e.classList.add('pop'); await wait(660); if (!on()) return
  e.classList.add('rise'); await wait(600); if (!on()) return
  const s = $('sheet'), lh = h - 20, end = Math.min(H - 150, 500)
  $('who').innerHTML = call(S.me.name)
  $('lettertext').textContent = LETTER[S.me.phase][0]
  $('dd').textContent = dday(S.me.today, S.me.days.reveal)
  $('again').textContent = S.me.wish?.[0] || S.me.phase === 'REVEAL' ? '들어가기' : '위시 쓰러 가기'
  s.style.cssText = `visibility:visible;top:${y + 10 - lh * 0.72}px;height:${lh * 0.72}px`
  void s.offsetHeight
  s.className = 'grow'
  s.style.cssText = `visibility:visible;top:36px;height:${end}px;left:20px;right:20px`
  move(e, end - h * 0.25)
  await wait(500)
  if (on()) $('again').focus({ preventScroll: true })
}
$('again').onclick = () => { enter(); if (!S.me.wish?.[0] && S.me.phase !== 'REVEAL') wish(0) }
$('back').onclick = () => busy || reset()
stack.addEventListener('click', (e) => { const b = e.target.closest('.face'); if (b) pick(+b.dataset.i) })
$('pad').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) key(b.dataset.k) })
addEventListener('keydown', (e) => {
  if (app.classList.contains('inside') || sel < 0) return
  if (/^\d$/.test(e.key)) key(e.key)
  else if (e.key === 'Backspace') key('지우기')
  else if (e.key === 'Escape' && !busy) reset()
})

const label = (p) => `<span class="to${p.nick?.length > 5 ? ' long' : ''}"><i>TO.</i><span>${withReal(p.nick, p.name)}</span></span>`
async function door() {
  try {
    people = await api('/players')
  } catch (e) {
    $('lead').innerHTML = `<button class="plain" id="retry">${esc(e.message)}. 다시 불러오기</button>`
    $('retry').onclick = door
    return
  }
  $('lead').textContent = '본인 봉투를 골라주세요'
  stack.innerHTML = people.map((p, i) => `<div class="env" style="z-index:${i + 1}">${envBack()}<button class="face" data-i="${i}" aria-label="${esc(p.nick ? `${p.nick}, ${p.name}` : p.name)} 봉투">${label(p)}<span class="no">No.${p.no}<i class="gem" style="--g:${(p.no - 1) % 8}"></i></span><span class="extra"><span class="lines"></span><span class="stamp"><svg viewBox="0 0 100 124"><use href="#st"/></svg></span><svg class="mark" viewBox="0 0 150 70"><use href="#mk"/></svg></span></button></div>`).join('')
  envs = [...stack.children]
  const host = people.find((p) => p.host)
  $('cr').textContent = host ? credit(host.name) : ''
  lay()
}
export function logoutToDoor(msg) {
  S.me = null
  closeLayer(true); leave(); reset(); door()
  if (msg) toast(msg)
}
whenLoggedOut(() => logoutToDoor('다시 로그인해주세요'))
addEventListener('edp-out', () => logoutToDoor())

const k = Math.min(3, Math.max(1, innerWidth / 390))
snow('snow1', Math.round(75 * k), 1.2, 4, 0.95)
snow('snow2', Math.round(16 * k), 2.5, 5.5, 0.85)
const ro = new ResizeObserver(() => { if (!busy) lay() })
ro.observe(app); ro.observe($('head'))

// 이미 로그인한 휴대폰이면 바로 안으로
const inside = await refresh().then(() => true, () => false)
if (inside) enter()
await door()
document.fonts?.ready.then(() => { if (!busy) lay() })
requestAnimationFrame(() => requestAnimationFrame(() => app.classList.remove('boot')))
