# Result Desk lab demo

## Architecture

```mermaid
flowchart LR
    Browser["Browser · React"] --> Caddy
    Caddy -->|Static assets| Client["nginx"]
    Caddy -->|/api| Server["Hono · auth, documents, exports"]
    Server -->|SQL| DB[("PostgreSQL · users, pages, records, layouts")]
    Server --> Files[("Uploads · originals and page images")]
    Server -->|PDF, OCR, validation, tables| Extractor["FastAPI · stateless"]
    Server -->|Excel or CSV| Caddy
```

The browser sends the session token to Hono. Hono checks ownership and document versions. The extractor reads the pages and validates the rows. Hono saves the results and builds downloads from the same table used for the preview.

## Before class

Follow the [Docker instructions](../README.md#run-everything-with-docker). Set a local admin email and password in the untracked `.env` before startup. Have a spreadsheet viewer installed. Use only the fictional [PDF](../server/tests/fixtures/sample-marksheet.pdf) and [scan](../server/tests/fixtures/sample-scan.png). Keep the [two-page example](../server/tests/fixtures/demo/source.pdf) ready to show page navigation.

## Five minutes

| Time | Presenter | Live steps |
| :-- | :-- | :-- |
| 0:00–1:00 | Anindya | Show the diagram, open http://localhost and register a teacher. Point out the private document library. In a separate browser profile, sign in as admin and open Users. |
| 1:00–2:00 | Maruf | Upload the scan, then the printed PDF. Show extraction progress and the two library entries. Open the PDF and point out PDF text versus OCR on the scan. |
| 2:00–3:15 | Twaha | Compare a selected row to the source crop. Filter rows needing review, edit a mark, press R to verify a row and refresh to show persistence. Show the validation settings. |
| 3:15–5:00 | Dipta | Open Export. Select Name, rename Marks to Score, move it with an arrow and edit a cell. Show the original reading. Export Excel, open Results and check the leading zeros and numeric score. Compare Source and review. Download CSV, return to the review, then delete the sample from the document menu. |

## Without internet

1. While online, build on the lab machine with `docker compose up -d --build`. Upload both samples once, open the spreadsheet and keep a copy of each download. The OCR model is bundled in the extractor image.
2. Stop with `docker compose stop` to keep the containers, database and uploads. Disconnect from the network and rehearse with `docker compose start`. Check `docker compose ps` and open http://localhost. If the containers were removed but images remain, use `docker compose up -d --no-build --pull never` from the same directory.
3. If Docker is unavailable during the presentation, show the local source PDF and scan beside the saved workbook and CSV. Trace a save with the [spreadsheet API examples](../server/docs/export.md). Keep the diagram and this guide available locally.
