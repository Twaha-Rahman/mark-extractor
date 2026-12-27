# Spreadsheet API

All paths below start with `/api/documents/:id`. Use a ready document that belongs to the signed-in user.

### Request headers

| Header | Value | Required |
| :-- | :-- | :-- |
| Authorization | `Bearer <JWT>` | Always |
| Content-Type | `application/json` | POST and PUT |

## GET /columns

Discovers columns from source images and returns the saved preview. A new document starts with Roll and Marks. The following example shows a saved one-column layout with a single row. The candidate list is shortened.

### Example response (200)

```json
{
  "version": 3,
  "candidates": [
    {"id":"roll","name":"Roll","source":"roll","kind":"text","regions":{}},
    {"id":"marks","name":"Marks","source":"mark","kind":"number","regions":{}}
  ],
  "overrides": {},
  "preview": {
    "columns": [{"id":"roll","name":"Roll","source":"roll","kind":"text","regions":{}}],
    "row_count": 1,
    "rows": [
      {"id":"p1-r1","page":1,"values":{"roll":"007"},"original":{"roll":"007"},"method":"PDF text","status":"Ready","issues":[]}
    ]
  }
}
```

## POST /columns/preview and PUT /columns

### Request body schema

| Field | Type | Required | Description |
| :-- | :-- | :-- | :-- |
| version | integer | Yes | Current document version |
| columns | array | Yes | 1–32 columns in output order |
| overrides | object | No | Row ID → selected column ID → string of up to 4096 characters. Defaults to an empty object. Send all retained edits on each request. |

Each column has a unique `id` (1–64 ASCII letters, digits, underscores or hyphens) and a nonblank `name` (up to 80 characters, unique ignoring case). Choose `kind` from `text` (default) and `number`. The `source` can be `roll`, `mark` or `region` (default). Select each built-in source at most once.

For a region, supply at least one box in `regions`. Keys are existing page numbers (up to 50 pages). Coordinates are fractions of the page in the order left, top, right, bottom. Both dimensions must be positive and the whole box must lie inside the page.

### Example request body

```json
{
  "version": 3,
  "columns": [
    {"id":"roll","name":"Student ID","kind":"text","source":"roll"},
    {"id":"custom-1","name":"Name","source":"region","regions":{"1":[0.3,0.15,0.7,0.9]}},
    {"id":"marks","name":"Score","kind":"number","source":"mark"}
  ],
  "overrides": {"p1-r1":{"marks":"32.5","custom-1":"Sample Student"}}
}
```

### Responses (200)

- POST returns the preview object directly, with `columns`, `rows` and `row_count`. Validation runs in memory. Nothing is saved.
- PUT returns `{ "document": DocumentDetail }` as in [GET document](documents.md). The example advances version 3 to 4. Changes to roll or mark update the reviewed record. Raw readings are preserved. Only edits to regions go into `export_overrides`. The layout and records commit together after validation.

## GET /export/:format?version=4

Pass the version returned by the save. The response is an attachment named after the source stem, for example `demo-export.results.xlsx`. The UTF-8 filename is encoded in `Content-Disposition`.

| Format | Response (200) |
| :-- | :-- |
| xlsx | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` with Results and Source and review sheets |
| csv | `text/csv; charset=utf-8` with a BOM, CRLF and quoted fields. Formula-like text starts with an extra apostrophe. |

Use text for identifiers with leading zeros. Open the workbook to see typed cells, original readings and warnings.

## Errors

```json
{"errCode":456,"errMsg":"Use unique IDs and headings and select each built-in column once"}
```

| HTTP status | Code | Meaning |
| :-- | :-- | :-- |
| 400 | 450–452 | Invalid version, plan, column count, fields or ID |
| 400 | 453–456 | Invalid heading, type, source, region or duplicate selection |
| 400 | 457–458 | Invalid edit, unselected column or missing row |
| 400 | 461 | Unsupported format |
| 401 | Auth | Missing or invalid bearer token |
| 404 | 300, 313 | Document unavailable to this user or missing page file |
| 409 | 301, 302 | Extraction incomplete or stale version. Reload the layout before retrying. |
| 422 | 459 | Extractor rejected the request |
| 503 | 460 | Extractor unavailable. No changes were committed. |
