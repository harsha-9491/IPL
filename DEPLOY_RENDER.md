# Deploying IPL Auction War Room to Render (with Custom Domain Guide)

This project is pre-configured for **Render Node Web Service** via [`render.yaml`](./render.yaml) and includes a `/api/health` check endpoint.

---

## Step 1: Push This Repository to GitHub

1. Create a new repository on [GitHub](https://github.com/new) (for example, `ipl-auction-war-room`). Leave it empty (no README/gitignore).
2. From the project folder, add your GitHub remote and push `main`:

```bash
cd /Users/harsha/.gemini/antigravity/scratch/ipl-auction-war-room
git remote add origin https://github.com/<YOUR_GITHUB_USERNAME>/ipl-auction-war-room.git
git branch -M main
git push -u origin main
```

---

## Step 2: Deploy Live on Render (`*.onrender.com`)

### Option A — 1-Click Blueprint (`render.yaml`, Recommended)
1. Sign in to the [Render Dashboard](https://dashboard.render.com/).
2. Click **New +** → **Blueprint**.
3. Connect your GitHub account and select the `ipl-auction-war-room` repository.
4. Render automatically detects `render.yaml` (`ipl-auction-war-room`, Node runtime, `free` plan, `/api/health` health check).
5. Click **Apply** / **Deploy Blueprint**.
6. Once the build completes (~2 minutes), Render publishes your live site at:
   `https://ipl-auction-war-room.onrender.com` (or your assigned `*.onrender.com` subdomain).

### Option B — Manual Web Service Setup
If creating a Web Service manually instead of using Blueprint:
- **Runtime:** `Node`
- **Build Command:** `npm ci --include=dev && npm run build`
- **Start Command:** `npm run start -- -H 0.0.0.0 -p $PORT`
- **Health Check Path:** `/api/health`
- **Plan:** `Free` (note: free Node web services sleep after 15 minutes of inactivity and wake in ~30–50s on the next request; upgrade to Starter anytime for always-on).

---

## Step 3: Attach Your Custom Domain Later

Once you purchase or pick a domain (e.g., `yourdomain.com`):

1. Open your service in the Render Dashboard → **Settings** → **Custom Domains**.
2. Click **+ Add Custom Domain** and add both `yourdomain.com` and `www.yourdomain.com` (or add them under `domains:` in `render.yaml`).
3. In your DNS registrar (Namecheap, GoDaddy, Porkbun, Google Domains, Cloudflare, etc.):
   - **Delete any `AAAA` (IPv6) records** on `@` and `www` (Render uses IPv4 and existing `AAAA` records break SSL verification).
   - For the **root/apex domain (`@`)**: add an **`A` record** pointing to Render's load balancer IP **`216.24.57.1`** (or an `ALIAS`/`ANAME` record pointing to `ipl-auction-war-room.onrender.com` if supported).
   - For the **`www` subdomain**: add a **`CNAME` record** pointing to `ipl-auction-war-room.onrender.com`.
   - *(Cloudflare DNS users)*: use `CNAME` for both `@` and `www` set to **DNS only (Grey Cloud)** during verification and SSL mode **Full**; once Render verifies SSL, you can re-enable proxy if desired.
4. Return to Render → **Custom Domains** and click **Verify**. Render automatically issues and renews free HTTPS/TLS certificates.
