# Opervia Twin on Vercel

Use the GitHub repository root as the Vercel project root. The configuration builds Vite under apps/web and serves FastAPI under /api on the same domain. Use Node 24. Leave project-level build and output overrides unset. The root vercel.json defines two services.

- `api` uses `apps/api/main.py` and preserves the /api prefix. Use /api for endpoint discovery and /api/docs for Swagger. /fastapi and /api/v1/health report active storage health. /api/v1/ready checks persistent account availability.
- `web` serves Vite assets and the React routes. Its page rewrite covers the current single-segment URLs such as /twin without intercepting module and asset paths.
- The browser fetches /api/v1 on the same origin. There are no runtime HTTP calls between Vercel services, so no service URL bindings are needed. PostgreSQL and Redis connections use their own provider URLs. Keep the continuous Redis worker on separate compute. Leave REDIS_URL unset unless that worker is running.
- For standalone Vite only, LOCAL_API_ORIGIN can override the local API proxy target.

## Local routing test

Use a migrated development PostgreSQL database with DATABASE_URL exported in your shell. From the repository root run `npm ci --prefix apps/web` and `npx vercel@69.10.0 dev --local`. Check /twin, /mark.svg, /api/openapi.json and /api/v1/health. Confirm an unknown API route returns JSON with status 404. Local mode does not pull hosted secrets.

## Database setup

1. Prepare a dedicated empty PostgreSQL database (for example, Neon). Check plan limits and pricing before provisioning. Use TLS. Keep its credentials out of Git and chat.
2. From the cloned repository root on Windows with Python 3.12, run the commands below in PowerShell. At the hidden prompt paste the direct PostgreSQL URL. This runs the project's Alembic migrations. Back up an existing database before any upgrade.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -c "import os,getpass,subprocess,sys; os.environ['DATABASE_URL']=getpass.getpass('Direct PostgreSQL URL: '); subprocess.run([sys.executable,'-m','alembic','upgrade','head'],check=True)"
```

## Deploy

1. [Import Opervia Twin](https://vercel.com/new/import?s=https%3A%2F%2Fgithub.com%2Fmanavpatel0085%2FOpervia-twin) using your GitHub account. Choose main and root ./ and use the services in vercel.json.
2. Set DATABASE_URL in Vercel's production environment to the provider's pooled PostgreSQL connection string with SSL enabled. Never use a VITE_ prefix. Use a separate migrated database for previews. Do not expose production credentials to untrusted builds.
3. Deploy. Visit /api/v1/health and confirm status ready. Open /twin, reload and verify that demo resources load. A successful health check alone does not verify migrations.
4. Set ORIGIN to your canonical HTTPS URL without a trailing slash if using a custom domain. Configure SMTP before using email actions. Redeploy after environment changes.

A local SQLite file cannot persist on Vercel. With DATABASE_URL absent, only temporary guest workspaces are available. These can reset between serverless instances. GET /api/v1/health checks database tables and the Owner role. A working guest sandbox reports HTTP 200 with demo-only status. Monitor /api/v1/ready for account readiness. It returns 503 while persistent accounts are unavailable. Persistent accounts require PostgreSQL. Run python scripts/test_guest.py to test guest isolation. Continuous workers and scheduled synchronization need separate hosting. Rate limits are per instance. Use platform protections and review public signup and demo usage before sharing widely. Roll back code via Vercel Deployments and coordinate any schema rollback separately.

For local verification, install pgserver==0.1.4 alongside requirements.txt on Linux and run python scripts/test_vercel.py. This checks ASGI with a disposable database, not hosted routing.

### Alternative PostgreSQL connections

The API reads the first nonempty server variable in this order: DATABASE_URL, POSTGRES_URL, SUPABASE_DB_URL. Set just one production connection. Use a PostgreSQL URI, never a Supabase HTTP URL, anonymous key or service role key. Keep the secrets out of the web build.

For a new Supabase project run Alembic with a direct or session-mode URL before switching the Vercel environment. Standard Supabase hosts automatically use opervia_private. For a custom host set OPERVIA_PRIVATE_SCHEMA=1 during migrations and at runtime. Keep this schema outside the Supabase Data API exposed schemas. A pooled connection with SSL is recommended for Vercel. Changing providers does not copy existing data. Preserve the original database until the migration and login tests are verified.

Redeploy after saving the connection. Verify /api/v1/ready returns 200, then test registration and a new login. To check the integration locally with disposable databases use python scripts/test_vercel.py SUPABASE_DB_URL or python scripts/test_vercel.py POSTGRES_URL.
