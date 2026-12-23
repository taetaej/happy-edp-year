import { serve } from '@hono/node-server'
import { app } from './app.js'
import { db } from './db.js'

await db()
serve({ fetch: app.fetch, port: 8797, hostname: '127.0.0.1' }, (i) => console.log(`API http://localhost:${i.port}/api · DB: ${process.env.DATABASE_URL ? 'Neon' : '내 컴퓨터(.data)'}`))
