# Result Desk (Mark Extractor)

Upload a printed marksheet as a PDF or image, check the extracted rolls and marks against the original, and export them to Excel or CSV.

| Folder | What it is |
| :-- | :-- |
| `client/` | React + Vite, served by nginx |
| `server/` | Hono + TypeScript REST API (MVC) with PostgreSQL |
| `extractor/` | Internal Python service that reads PDFs and images, see [its README](extractor/README.md) |

```
Browser -> Caddy -> client (static files)
                 -> server (/api/*) -> PostgreSQL
                                    -> extractor (internal only)
```

See the [five-minute lab demo](docs/DEMO.md) for the architecture, sample files and offline setup.

## Prerequisites

- **[Docker](https://www.docker.com/)** and **Docker Compose**
- For development: **[Node.js](https://nodejs.org/)** v22 or higher and **[pnpm](https://pnpm.io/)** (`corepack enable`)

## Run everything with Docker

```bash
cp .env.example .env
docker compose up -d --build
```

Open `http://localhost` and create an account. To get an admin account as well, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` before starting.

```bash
docker compose logs -f server   # follow the server logs
docker compose down             # stop
docker compose down -v          # stop and delete the database and uploads
```

## Development

```bash
cp .env.example .env
docker compose up -d --build db extractor

cd server
pnpm install
pnpm seed      # demo accounts and two sample documents
pnpm dev       # http://localhost:5000

# in a second terminal
cd client
pnpm install
pnpm dev       # http://localhost:5173, proxies /api to the server
```

Stop the Docker server first if it is running (`docker compose stop server`): both use port 5000.

`pnpm seed` can be run again at any time to reset the sample documents. It creates:

| Account | Email | Password |
| :-- | :-- | :-- |
| User, with two documents | `demo@example.com` | `demo12345` |
| Admin | `admin@example.com` | `admin12345` |

The sample documents are only visible when the server runs with `pnpm dev`, because their files are stored in `server/uploads/`.

## Configuration

Every setting is listed in [`.env.example`](.env.example) and read in one place, [`server/src/config/env.ts`](server/src/config/env.ts). In production the server refuses to start without `POSTGRES_PASSWORD` and `JWT_SECRET`.

## API tests

With the seeded development server running with `RATE_LIMIT_ENABLED=false pnpm dev`:

```bash
./.github/scripts/run-api-tests.sh        # all collections

# one collection
cd server && pnpm dlx newman@6 run tests/postman/documents.json --working-dir tests/fixtures
```

API documentation is in [`server/docs/`](server/docs/). The extractor has its own [tests](extractor/README.md#tests).

## Branches and deployment

Pull requests go into `dev`. CI builds the images, lints the client, and runs the extractor tests and every Postman collection. Pushing to `main` or `release` deploys to the VM, where Caddy obtains HTTPS certificates for the domains in `SITE_ADDRESS`.

| Service | Address |
| :-- | :-- |
| Caddy (entrypoint) | `http://localhost`, ports 80 and 443 |
| Server | `http://localhost:5000` (this machine only) |
| Extractor | `http://localhost:8001` (this machine only) |
| PostgreSQL | `localhost:5432` (this machine only) |

The original single-user Python app is preserved at the tag `legacy-ui`.

## License

[MIT](LICENSE). See [THIRD_PARTY_NOTICES.md](extractor/THIRD_PARTY_NOTICES.md) for the extraction components.
