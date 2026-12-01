# Window glass data

`glass-data.json` is the only place verified window openings live. The designer still shows a typical class size from `vehicles.ts` so measuring is optional. A typed size overrides that, and a verified row overrides the class size until the fields are edited.

## Schema

Each object in `entries`:

| Field | Required | Meaning |
| --- | --- | --- |
| `year` or `yearFrom` / `yearTo` | yes | A single model year, or an inclusive range. `yearFrom` must not be after `yearTo`. |
| `make` | yes | Manufacturer, matched without case or extra spaces. |
| `model` | yes | Model name, matched the same way. |
| `body` or `bodyClass` | no | Trim or vPIC body class. When set, the decoded body must mention it. |
| `trim` | no | Optional trim note. Not used for matching. |
| `window` | yes | One of `windshield`, `windshield_strip`, `rear`, `front_side_left`, `front_side_right`, `rear_side_left`, `rear_side_right`. |
| `widthIn`, `heightIn` | yes | Opening size in inches. Positive finite numbers. |
| `source` | yes | URL or other citation for the measurement. |
| `partNumber` | no | NAGS, OEM, or other part number. |
| `verified` | yes | `true` only after a person has checked the source. |

## What the app loads

The loader drops invalid rows and every row with `verified` not strictly `true`. A match on year, make, and model can pre-fill the opening fields. Those fields stay editable. The cutter limits in `limits.ts` still apply.

Do not add a row without a real source, and do not set `verified` to `true` for a guess. The shipped file starts with an empty `entries` array. Production sizes are added later from a verified dataset.
