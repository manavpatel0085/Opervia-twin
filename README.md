# Opervia Twin

**Celestial Ivory Signature Edition** · Visualize. Automate. Optimize.

[Deploy on Vercel](docs/vercel.md)
https://opervia-twin.vercel.app/

An interactive AWS digital twin and operations lab. Explore the five-service storefront, open the full 14-resource inventory, design a versioned architecture, simulate a failure, investigate telemetry and generate a downloadable report. Registration is optional for the seeded demo.

![Workspace overview](docs/screenshots/overview.png)

## Start locally

Use Python 3.12, Node 24, npm 11 and a current WebGL2 browser. The default database is a local SQLite file. From the repository root on Linux or macOS run

```sh
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r apps/api/requirements.txt
npm ci --prefix apps/web
npm run build --prefix apps/web
alembic upgrade head
uvicorn app.main:app --app-dir apps/api --port 3000
```

Open http://localhost:3000. Use localhost, or HTTPS for any remote host, so browsers accept secure session cookies. The built site, demo, exports and local assistant run offline. Swagger UI uses CDN assets. The schema is also available offline at [docs/openapi.json](docs/openapi.json).

For hot reload start the API on 8100 and use `npm run dev --prefix apps/web -- --port 3000`. The Vite config forwards /api. Changing between database engines requires migrations against the chosen database. Never reuse an unrelated database.

## Docker and PostgreSQL

Copy .env.example to .env. Set POSTGRES_PASSWORD to a randomly generated URL-safe value such as the output of `openssl rand -hex 32`. Set ORIGIN to the browser origin. Keep the file private. Then use

```sh
docker compose up --build -d
docker compose ps -a
curl -f http://localhost:3000/api/v1/health
docker compose logs --tail 40 worker
docker compose down
```

The migration container should exit successfully. PostgreSQL retains records in a named volume. The worker uses Redis for AWS jobs. Cloud permissions, billing calls and scheduled sync are disabled by default. A single-host, non-container installation reads exported environment variables directly.

## Try it

- **Launch Workspace** creates a temporary guest identity with its own database workspace. **Sign in** offers registration. Guest records are separate and do not transfer. Export draft JSON before changing accounts.
- Open **Digital Twin**. Use drag to orbit, right-drag to pan and the wheel to zoom. Switch to Design, add components, set positions and connect them. The floppy-disk button saves a database version. The folder opens templates, versions and exports.
- Choose Simulation, select EC2 and run an outage. The dependency model highlights at-risk nodes. Reset to return to original health.
- In DevOps Automation choose Test failure or Manual approval. Explore history, review security evidence and record investigation notes. The simulation executes no shell, AWS deployment or Terraform provider.
- Find pages or services with Ctrl K. Open Presentation for the nine-step guided demo, or use the [walkthrough](docs/academic.md).
- To inspect AWS, use a verified account and create a separate AWS workspace. Follow the [operator guide](docs/operator.md) before connecting any role.

## Engineering

| Location | Responsibility |
| --- | --- |
| apps/web/src | React Router workspace, editor, operations, administration and reports |
| apps/web/src/three | React Three Fiber scene, procedural models, projection fallback |
| apps/api/app | FastAPI, auth, data access, seed service, AWS worker and integrations |
| database | Alembic revisions and PostgreSQL DDL reference |
| infrastructure | Nginx TLS example and AWS discovery role |
| tests, scripts, apps/web | Pytest, PostgreSQL harness, Vitest and Playwright |
| docs, assets/branding | Screenshots, report, runbook and original SVG marks |

The API and worker share a Python package and container to keep model and permission handling consistent. Feature files combine related detail panels and forms. This avoids separate packages for pages with one consumer. The design system uses CSS variables, Tailwind, Lucide and local fonts. Server state uses a small typed fetch layer. See [implementation status](PROGRESS.md) for differences from the target architecture.

### Checks

```sh
source .venv/bin/activate
PYTHONPATH=apps/api pytest -q tests
pip install pgserver==0.1.4
PYTHONPATH=apps/api python scripts/test_pg.py
npm run unit --prefix apps/web
npm run build --prefix apps/web
```

Run the server on localhost port 3000 in another terminal. Run `npm test --prefix apps/web` and `npm run acceptance --prefix apps/web`. Set CHROME to your installed Chromium executable if different from /usr/bin/chromium. The acceptance script writes screenshots to docs/screenshots. Use disposable test databases only. Tests recreate tables and the PostgreSQL harness uses a private cluster under .data.

See [security](SECURITY.md), [deployment and recovery](docs/operator.md), [design](docs/design.md) and [academic documentation](docs/academic.md). This is a development release. Read the limitations before using it with any real organization.
