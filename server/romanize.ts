/** 한글 이름을 봉투에 쓸 영어 표기로 바꾼다. 성을 먼저, 이름은 붙여서 쓴다 (홍길동 → Hong Gildong) */
const SUR: Record<string, string> = Object.fromEntries(
  '김Kim 이Lee 박Park 최Choi 정Jung 강Kang 조Jo 윤Yoon 장Jang 임Lim 한Han 오Oh 서Seo 신Shin 권Kwon 황Hwang 안Ahn 송Song 전Jeon 홍Hong 유Yoo 고Ko 문Moon 양Yang 손Son 배Bae 백Baek 허Heo 남Nam 심Shim 노Noh 하Ha 곽Kwak 성Sung 차Cha 주Joo 우Woo 구Koo 민Min 류Ryu 나Na 진Jin 지Ji 엄Um 채Chae 원Won 천Cheon 방Bang 공Kong 현Hyun 함Ham 변Byun 염Yeom 여Yeo 추Choo'
    .split(' ').map((x) => [x[0], x.slice(1)]),
)
const L = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h']
const V = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'oo', 'wo', 'we', 'wi', 'yoo', 'eu', 'ui', 'i']
const T = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't']
const syl = (c: string) => {
  const n = c.charCodeAt(0) - 0xac00
  if (n < 0 || n > 11171) return c
  const l = Math.floor(n / 588), v = Math.floor((n % 588) / 28)
  if (c === '수') return 'su'
  return (l === 11 && v === 20 ? 'y' : L[l]) + V[v] + T[n % 28]
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export function romanize(name: string): string {
  if (!/^[가-힣]{2,}$/.test(name)) return name
  return `${SUR[name[0]] ?? cap(syl(name[0]))} ${cap([...name.slice(1)].map((c, i) => (c === '이' && !i ? 'i' : syl(c))).join(''))}`
}
