import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'
import { geocodeAddress, lookupFootprint } from './api/lib/lookup.mjs'

function json(res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (b: string) => void }, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

function localApiPlugin(): Plugin {
  return {
    name: 'deckdudes-local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) {
          next()
          return
        }
        try {
          const url = new URL(req.url, 'http://localhost:5173')
          if (url.pathname === '/api/geocode') {
            const result = await geocodeAddress(url.searchParams.get('q') || '')
            json(res, result.ok ? 200 : 404, result)
            return
          }
          if (url.pathname === '/api/footprint') {
            const lat = Number(url.searchParams.get('lat'))
            const lon = Number(url.searchParams.get('lon'))
            const result = await lookupFootprint(lat, lon)
            json(res, result.ok ? 200 : 404, result)
            return
          }
          json(res, 404, { ok: false, error: 'Unknown API route' })
        } catch (error) {
          json(res, 500, { ok: false, error: error instanceof Error ? error.message : 'Lookup failed' })
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [vue(), localApiPlugin()],
  server: {
    port: 5173,
    strictPort: true,
  },
})
