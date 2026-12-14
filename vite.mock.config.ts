import { defineConfig, mergeConfig, type Plugin } from 'vite'
import base from './vite.config'

// `npm run dev:mock`: the real app and the real API handlers with an in-memory database and a stand-in AI.
// Costs no credits and needs no Netlify login. Data resets when the server restarts.

function mockApi(): Plugin {
  return {
    name: 'notebook-mock-api',
    async configureServer(server) {
      const { testDb } = await server.ssrLoadModule('/test/db.ts')
      const api = await server.ssrLoadModule('/netlify/lib/api.ts')
      const { mockReader, mockWriter, mockRouter } = await server.ssrLoadModule('/test/mock-reader.ts')
      const deps = { db: await testDb(), read: mockReader, write: mockWriter, route: mockRouter, now: () => new Date(), dailyCap: 25 }

      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        if (!url.pathname.startsWith('/api/notebooks')) return next()
        const chunks: Buffer[] = []
        for await (const chunk of req) chunks.push(chunk as Buffer)
        const request = new Request(url, {
          method: req.method,
          headers: req.headers as Record<string, string>,
          body: ['GET', 'HEAD'].includes(req.method ?? 'GET') ? undefined : Buffer.concat(chunks),
        })
        const parts = url.pathname.split('/').filter(Boolean) // api, notebooks, slug, pages, pageId, lines
        let response: Response
        if (parts.length === 2) response = await api.handleCreateNotebook(request, deps)
        else if (parts.length === 3) {
          // NU_MOCK_SLOW_GET=4000 imitates a sleeping database waking up, to test what the trader sees meanwhile.
          const slow = Number(process.env.NU_MOCK_SLOW_GET ?? 0)
          if (slow && req.method === 'GET') await new Promise((r) => setTimeout(r, slow))
          response = await api.handleNotebook(request, deps, parts[2])
        }
        else if (parts.length === 4 && parts[3] === 'pages') response = await api.handleReadPage(request, deps, parts[2])
        else if (parts.length === 4 && parts[3] === 'ask') response = await api.handleAsk(request, deps, parts[2])
        else if (parts.length === 4 && parts[3] === 'unwrap') response = await api.handleUnwrap(request, deps, parts[2])
        else if (parts.length === 5) response = await api.handleDeletePage(request, deps, parts[2], parts[4])
        else if (parts.length === 6 && parts[5] === 'lines') response = await api.handleSavePageLines(request, deps, parts[2], parts[4])
        else response = Response.json({ error: 'Not found' }, { status: 404 })
        res.statusCode = response.status
        response.headers.forEach((v, k) => res.setHeader(k, v))
        res.end(Buffer.from(await response.arrayBuffer()))
      })
    },
  }
}

export default mergeConfig(base, defineConfig({ plugins: [mockApi()] }))
