import { resolve } from 'path'
import { defineConfig, loadEnv } from 'vite'
import { createHandler } from './server/handler.js'
import { services } from './server/services.js'

function localApiDevPlugin() {
  let handler
  return {
    name: 'health-quest-local-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      for (const [key, value] of Object.entries(env)) {
        if (value !== '' && process.env[key] === undefined) {
          process.env[key] = value
        }
      }
      handler = createHandler(services)

      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '/'
        if (url === '/teachermonitor' || url.startsWith('/teachermonitor?')) {
          req.url = url.replace('/teachermonitor', '/teacherMonitor.html')
          return next()
        }
        if (!url.startsWith('/api/')) return next()

        const chunks = []
        for await (const chunk of req) chunks.push(chunk)
        const body = Buffer.concat(chunks).toString('utf8')
        const [pathname, rawQuery = ''] = url.split('?')
        const queryStringParameters = Object.fromEntries(new URLSearchParams(rawQuery))

        const result = await handler({
          path: pathname,
          rawQuery,
          queryStringParameters,
          httpMethod: req.method || 'GET',
          headers: req.headers,
          body,
        })

        res.statusCode = result.statusCode
        for (const [k, v] of Object.entries(result.headers || {})) {
          res.setHeader(k, v)
        }
        res.end(result.body)
      })
    },
  }
}

export default defineConfig({
  plugins: [localApiDevPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        teacherMonitor: resolve(import.meta.dirname, 'teacherMonitor.html'),
      },
    },
  },
})
