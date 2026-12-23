import { $, api, run } from './ui.js'
import { refresh } from './state.js'

/** 비밀번호를 처음 만든 직후 닉네임을 묻는다. 건너뛰면 실명으로 보인다 */
export function askNick() {
  const d = $('dlg')
  d.innerHTML = `<h2>닉네임을 정해주세요</h2><p>화면에는 닉네임이 크게, 이름은 작게 보여요. 나중에 내 정보에서 바꿀 수 있어요.</p><form id="nform"><input type="text" id="nick" maxlength="10" aria-label="닉네임" placeholder="10자까지" autocomplete="off"><p class="err" id="nerr" role="alert"></p><button type="button" class="soft" id="nskip">나중에</button><button class="go" id="nok">정하기</button></form>`
  $('nskip').onclick = () => d.close()
  $('nform').onsubmit = (e) => {
    e.preventDefault()
    const nick = $('nick').value.trim()
    if (!nick) return $('nick').focus()
    run($('nok'), async () => {
      try { await api('/me/nick', 'PUT', { nick }); await refresh(); d.close() } catch (x) { $('nerr').textContent = x.message }
    })
  }
  d.showModal()
  return new Promise((r) => d.addEventListener('close', r, { once: true }))
}
