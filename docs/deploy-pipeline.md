# Deploy pipeline — GHCR → Coolify

Build the Quasar SPA in **GitHub Actions**, push `ghcr.io/cambrix-solutions/greyon`, then tell Coolify to pull and redeploy. The prod server no longer runs Nixpacks/npm build.

**Panel:** https://coolify.ictcenter.blog  
**Image:** `ghcr.io/cambrix-solutions/greyon:latest`  
**Workflow:** `.github/workflows/docker-image.yml` (push to `main` or `workflow_dispatch`)

```
push to main → docker-image.yml
                 → docker build (Vite bake-in) → push GHCR (:latest + :sha)
                 → POST Coolify deploy webhook
               Coolify pulls image → nginx:alpine on port 80
```

Lint/build checks stay in `.github/workflows/ci.yml` and do **not** deploy.

---

## One-time setup (Max)

### 1. GitHub Actions variables (repo → Settings → Secrets and variables → Actions → Variables)

Map Coolify’s former **build** env into GitHub **variables** (not secrets — these are public URLs / mode flags):

| Variable                 | Expected prod value          | Notes                                                           |
| ------------------------ | ---------------------------- | --------------------------------------------------------------- |
| `VITE_APP_MODE`          | `production`                 | Was set on Coolify; selects hosts in `apiConfig.ts`             |
| `VITE_USE_API`           | `true`                       | Was set on Coolify; kept for compatibility                      |
| `VITE_ENGINE_URL`        | `https://engine.greyon.site` | Optional override; empty → production default in `apiConfig.ts` |
| `VITE_ENGINE_PUBLIC_URL` | `https://engine.greyon.site` | Absolute engine host for Google OAuth redirects                 |

`NIXPACKS_NODE_VERSION` was Coolify/Nixpacks-only. The Dockerfile already uses `node:24-alpine` — do **not** add this as a GitHub variable.

Optional (not passed by the current Dockerfile; only if you extend the image later):

| Variable      | Expected value            | Notes                                                                |
| ------------- | ------------------------- | -------------------------------------------------------------------- |
| `VITE_GTM_ID` | _(your GTM container id)_ | Read in `src/boot/analytics.ts`; leave unset until analytics is live |

### 2. GitHub Actions secrets (already present — verify)

Reuse the existing secrets (same names as the old `ci.yml` deploy step):

| Secret                   | Role                                                                      |
| ------------------------ | ------------------------------------------------------------------------- |
| `COOLIFY_DEPLOY_WEBHOOK` | Full Coolify deploy URL for the SPA app (Application → Webhooks / Deploy) |
| `COOLIFY_API_TOKEN`      | Coolify **Keys & Tokens** API token, sent as `Authorization: Bearer …`    |

`docker-image.yml` skips deploy (exit 0) if either secret is missing. If deploy returns **401**, refresh `COOLIFY_API_TOKEN` in Coolify and update the repo secret — that was why `ci.yml` failed on every push to `main` after a green build.

Do **not** create `COOLIFY_TOKEN` / `COOLIFY_URL` / `COOLIFY_FRONTEND_UUID` unless you intentionally switch to the `/api/v1/deploy?uuid=…` form; this repo sticks to the webhook + API token pair above.

### 3. Make the GHCR package public

The GitHub repo is public. After the first successful image push:

1. GitHub → **Packages** → `greyon` (or org packages for `cambrix-solutions`)
2. Package settings → **Change visibility** → **Public**

Coolify can then pull `ghcr.io/cambrix-solutions/greyon:latest` with **no** `docker login`. No `read:packages` PAT is required on the server.

### 4. Switch the Coolify SPA app to Docker Image

1. Coolify → Greyon SPA application
2. **Build Pack** → **Docker Image** (not Nixpacks / Dockerfile-from-git)
3. Image: `ghcr.io/cambrix-solutions/greyon:latest`
4. **Ports Exposes** → `80` (unchanged; `nginx.conf` listens on 80 with SPA `try_files` fallback)
5. Keep the same domains / HTTPS proxy settings
6. Remove Coolify **build** env that only mattered for Nixpacks (`NIXPACKS_NODE_VERSION`, and the `VITE_*` build args — those are baked in Actions now)
7. **Disable auto-deploy on git push** (Coolify must not rebuild from git; Actions owns the image)

### 5. Smoke-check

1. Merge to `main` (or run **Docker image** → Run workflow)
2. Confirm GHCR has `:latest` and `:<short-sha>`
3. Confirm Coolify deployment succeeded
4. Open `/` and a deep route (e.g. `/rooms`) — both should return the SPA (HTTP 200)

---

## VITE_* inventory (what the app reads)

| Name                     | Where read / declared                                              | Production expectation             |
| ------------------------ | ------------------------------------------------------------------ | ---------------------------------- |
| `VITE_APP_MODE`          | `src/helpers/api/apiConfig.ts`, `.env.example`, Dockerfile ARG     | `production`                       |
| `VITE_USE_API`           | `.env.example`, Dockerfile ARG, `env.d.ts` (runtime always API-on) | `true`                             |
| `VITE_ENGINE_URL`        | `apiConfig.ts`, `.env.example`, Dockerfile ARG                     | `https://engine.greyon.site`       |
| `VITE_ENGINE_PUBLIC_URL` | `apiConfig.ts`, `.env.example`, Dockerfile ARG                     | `https://engine.greyon.site`       |
| `VITE_GTM_ID`            | `src/boot/analytics.ts`, `.env.example`, `env.d.ts`                | optional; unset until GTM is ready |
| `VITE_API_BASE_URL`      | `env.d.ts` only — **not** read in `src/`                           | unused; ignore                     |

`quasar.config.ts` sets `build.env.clientPrefix: "VITE_"` so Vite exposes these to the client. It also reads **`ENGINE_PROXY_TARGET`** (non-`VITE_`, Node-only) for the local `/engine` proxy — not used in production Docker builds.

---

## Local parity

```bash
docker build \
  --build-arg VITE_APP_MODE=production \
  --build-arg VITE_USE_API=true \
  --build-arg VITE_ENGINE_URL=https://engine.greyon.site \
  --build-arg VITE_ENGINE_PUBLIC_URL=https://engine.greyon.site \
  -t greyon-spa .

docker run --rm -p 8080:80 greyon-spa
# curl -I http://127.0.0.1:8080/
# curl -I http://127.0.0.1:8080/rooms
```

Dockerfile + `nginx.conf` are the source of truth for the image (Node 24 build → `nginx:alpine` serving `dist/spa`).
