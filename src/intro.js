// 첫 화면 앞에 나오는 장면. 어두운 방에서 E, D, P 글자 초가 차례로 켜지고 2026이 2027로 바뀐다.
// 로그인 전에는 열 때마다, 로그인한 휴대폰에서는 하루 한 번만 나온다. 누르면 바로 넘어간다.
import { $, wait } from './ui.js'

const root = document.documentElement, bar = document.querySelector('meta[name=theme-color]'), day = bar.content
const today = () => new Date().toDateString()
const save = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k) } catch {} }
export const remember = (on) => save('edp-in', on ? '1' : '')

// 불이 0, 1, 2, 3개 켜졌을 때의 케이크 사진을 겹쳐 두고 차례로 드러낸다. 숫자는 E, D, P 심지의 위치(%)
const WICKS = [[36.08, 1.78], [50.43, 0.72], [62.85, 1.68]]
const HTML = `<div class="yr"><span>202</span><span class="dg"><i>6</i><i>7</i></span></div>
<div class="ck"><u class="halo"></u>${[0, 1, 2, 3].map((n) => `<img class="s${n}" src="/gem/edp${n}.webp" alt="">`).join('')}${WICKS.map(([x, y]) => `<b class="fl" style="left:${x}%;top:${y}%"><img src="/gem/flame.webp" alt=""></b>`).join('')}</div>`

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
  await Promise.race([Promise.all([...[...el.querySelectorAll('img')].map((i) => i.decode()), document.fonts.load("italic 400 100px 'Instrument Serif'", '2027')]).catch(() => {}), until(3000)])
  if (on) el.classList.add('c0')
  for (const [ms, c] of [[800, 'c1'], [750, 'c2'], [850, 'c3'], [2600, '']]) {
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
