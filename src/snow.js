// 내리는 눈. 움직임 줄이기를 켠 기기에서는 멈춘 눈만 그린다.
const still = matchMedia('(prefers-reduced-motion:reduce)').matches
const rnd = (a, b) => a + Math.random() * (b - a)
export function snow(id, count, min, max, alpha) {
  const c = document.getElementById(id), x = c.getContext('2d')
  const flakes = Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random(), r: rnd(min, max), w: rnd(0, 6.3), v: rnd(0.8, 1.25) }))
  let W, H, last = 0
  function draw(dt) {
    x.clearRect(0, 0, W, H)
    x.fillStyle = '#fff'
    for (const f of flakes) {
      f.y += (dt * (14 + f.r * 9) * f.v) / H
      f.w += dt * 0.8
      if (f.y > 1.03) { f.y = -0.03; f.x = Math.random() }
      x.globalAlpha = alpha * (0.6 + (0.4 * (f.r - min)) / (max - min))
      x.beginPath()
      x.arc(f.x * W + Math.sin(f.w) * f.r * 4, f.y * H, f.r, 0, 7)
      x.fill()
    }
  }
  function size() {
    const d = Math.min(2, devicePixelRatio || 1)
    W = innerWidth; H = innerHeight
    c.width = W * d; c.height = H * d
    x.setTransform(d, 0, 0, d, 0, 0)
    draw(0)
  }
  size()
  addEventListener('resize', size)
  if (!still) requestAnimationFrame(function go(t) {
    if (getComputedStyle(c).display !== 'none') draw(Math.min(0.05, (t - last) / 1e3))
    last = t
    requestAnimationFrame(go)
  })
}
