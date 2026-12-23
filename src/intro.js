// 첫 화면 앞에 나오는 장면. 어두운 방에서 초 세 개가 차례로 켜지고 2026이 2027로 바뀐다.
// 로그인 전에는 열 때마다, 로그인한 휴대폰에서는 하루 한 번만 나온다. 누르면 바로 넘어간다.
import { $, wait } from './ui.js'

const root = document.documentElement, bar = document.querySelector('meta[name=theme-color]'), day = bar.content
const today = () => new Date().toDateString()
const save = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k) } catch {} }
export const remember = (on) => save('edp-in', on ? '1' : '')

const FLAME = '<svg viewBox="0 0 40 80"><path fill="url(#fl)" d="M20 2C23 20 35 34 35 54a15 21 0 0 1-30 0C5 34 17 20 20 2"/><path fill="#fff" opacity=".9" d="M20 34c2 9 8 16 8 26a8 12 0 0 1-16 0c0-10 6-17 8-26"/></svg>'
const HTML = `<div class="yr"><span>202</span><span class="dg"><i>6</i><i>7</i></span></div>
<div class="ck"><u class="halo"></u><img class="dim" src="/gem/intro.webp" alt=""><img class="lit" src="/gem/intro.webp" alt="">${[[39.61, 8.75], [59.28, 12.49], [49.45, 0.29]].map(([x, y]) => `<b class="fl" style="left:${x}%;top:${y}%">${FLAME}</b>`).join('')}</div>`

export async function intro() {
  const el = $('intro')
  let skip
  const skipped = new Promise((r) => (skip = r)), key = (e) => { if (!e.metaKey && !e.ctrlKey) skip() }
  el.innerHTML = HTML
  el.className = ''
  root.classList.add('night')
  bar.content = '#071a33'
  el.addEventListener('click', skip)
  addEventListener('keydown', key)
  let on = true
  skipped.then(() => (on = false))
  const until = (ms) => Promise.race([wait(ms), skipped])
  // 그림과 서체가 준비된 다음에 시작한다. 느린 통신에서는 3초까지만 기다린다
  await Promise.race([Promise.all([el.querySelector('.lit').decode(), document.fonts.load("italic 400 100px 'Instrument Serif'", '2027')]).catch(() => {}), until(3000)])
  if (on) el.classList.add('c0')
  for (const [ms, c] of [[700, 'c1'], [600, 'c2'], [750, 'c3'], [2300, '']]) {
    await until(ms)
    if (!on) break
    if (c) el.classList.add(c)
  }
  removeEventListener('keydown', key)
  save('edp-intro', today())
  root.classList.remove('night')
  bar.content = day
  el.classList.add('out')
  await wait(1050)
  el.className = 'off'
  el.innerHTML = ''
}
if (root.classList.contains('night')) intro()
else $('intro').className = 'off'
