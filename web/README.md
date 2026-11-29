# web/ — ArthaCheck Next.js frontend

Production Next.js 16 App Router application. See the repository-root
[README.md](../README.md) for product overview, setup, verification and
deployment. Start here:

```bash
npm ci
npm run dev        # http://localhost:3000 (expects the FastAPI backend on :8000)
npm run typecheck && npm run lint && npm test && npm run build
```

Environment: copy `.env.example` (documented, no secrets). Deployment target is
Vercel with the project **Root Directory set to `web/`**.
