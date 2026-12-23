import { defineConfig } from 'vite'

// 카카오톡 미리보기 그림은 전체 주소가 있어야 뜬다. Vercel 빌드에서는 실제 주소를 넣어 준다.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
const origin = host ? `https://${host}` : ''

export default defineConfig({
  plugins: [{ name: 'og-url', transformIndexHtml: (html) => html.replaceAll('%ORIGIN%', origin) }],
  server: { port: 5183, strictPort: true, proxy: { '/api': 'http://localhost:8797' } },
})
