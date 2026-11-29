# PhonePe Pulse: Data Visualization & Exploration

Interactive geo dashboard of India's digital payments (2018 Q1 to 2022 Q4), built on the pre-processed PhonePe Pulse CSVs.

## Run it

Double-click **`index.html`** (Chrome, Edge, Firefox or Safari). No install, no internet, no server: fonts, chart library, data and maps are inside the folder. Keep the `assets` folder next to `index.html`.

Mac, one paste:
```bash
cd ~/Downloads && unzip -oq phonepe-pulse-dashboard.zip && cd phonepe-pulse-dashboard && open index.html
```
Optional local server (only if your browser blocks something on `file://`): `./start-mac-linux.sh` or `start-windows.bat`, then http://localhost:8000.
Not sure your browser is fine? Open **`selftest.html`**; it runs 17 checks and tells you.

## What it does

| Requirement | Where |
|---|---|
| Interactive geo visualization | India state map; click a state and the map switches to that state's **district map**. Hover, zoom, pan, quarter-by-quarter play |
| At least 10 dropdowns | 11 dropdowns / 131 options: Metric, Payment type, Device brand, Year, Quarter, State, Compare with, Rank by, Show top, Growth basis, Map colours |
| Layers (users, transaction value) | 6 switchable metrics: value, transactions, users, ticket size, txns per user, value per user |
| Top users and top transactions | Ranking (states or districts), drill-down table with sorting and CSV download, "Reach vs. habit" scatter |
| Growth rate, YoY, CAGR | Growth chart (YoY or QoQ), KPI deltas, compound annual growth KPI |
| KPIs (volume, engagement, revenue) | Six KPI cards with sparklines; click one to switch the whole dashboard to it |
| Insights | Auto-written "What the data says" panel and `INSIGHTS.md` |
| Extras | Dark and light themes, shareable links (the view is in the URL), responsive, keyboard friendly, respects "reduce motion" |

## Folder map

| Path | What it is |
|---|---|
| `index.html`, `selftest.html` | The dashboard and a browser self-check |
| `assets/` | `app.js`, `engine.js`, `style.css`, data bundle `data.js`, maps `geo.js` and `geo_districts.js`, bundled ECharts and fonts |
| `data/source_csv/` | The six original CSVs, untouched |
| `data/merged/` | Clean merged tables for Tableau / Power BI (with quarter dates) |
| `data/VALIDATION.txt`, `data/GEO_MATCH_REPORT.txt` | Data reconciliation and map-matching reports |
| `bi/` | Step-by-step Power BI and Tableau guides with DAX / calculated fields |
| `scripts/` | `prepare_data.py`, `build_geo.py` (rebuild data and maps), `test_engine.js` (engine checks) |
| `INSIGHTS.md` | Findings from the dashboard |

## Numbers are kept honest

- **Registered users are a running total**: never added across quarters; a year shows its Q4 value.
- **Brand data stops at 2022 Q1** in the source. Later periods show the latest snapshot and say so.
- **District data has no payment-type split**: the dashboard says so whenever a filter cannot apply.
- **Growth with no earlier period** is a gap, never 0 or infinity. Tiny bases are excluded from "fastest riser".
- **Checks run**: no missing values or duplicates; `aggregated_*` totals equal `map_*` totals exactly; 36 state names match the map; 718 of 732 districts matched to boundaries (94.6% of value; the rest are listed in `GEO_MATCH_REPORT.txt`).

## Known limits (real ones)

- **Not a Tableau/Power BI file.** `.twbx` and `.pbix` are proprietary formats I cannot produce. Use `data/merged/` and the `bi/` guides (written carefully but not run inside those apps).
- **Data ends at 2022 Q4.** The public PhonePe repo now has newer data, but its format changed (payment categories are P2P / Retail / Utility and amounts moved), so appending it would silently mix incompatible numbers. I did not do that.
- **District map is approximate.** Boundaries are 2011-based with updates; districts created later are drawn as part of their parent or missing (for example Mumbai Suburban). States with fewer than four mapped districts (Delhi, Goa, Chandigarh, Ladakh, Lakshadweep, Andaman, Dadra & Nagar Haveli & Daman & Diu) show as one area; their districts still appear in the ranking and table. Boundaries are simplified, not survey-grade.
- **Tested in headless Chromium** (desktop and phone-sized). Firefox and Safari could not be installed where this was built. The code avoids exotic features and has fallbacks, and `selftest.html` lets you check any browser in seconds.
- Telangana's per-user numbers are unusually high in the source data; they are shown as provided.

Independent analysis of the public PhonePe Pulse dataset; not an official PhonePe product. ECharts is Apache-2.0 (see `assets/vendor`).
