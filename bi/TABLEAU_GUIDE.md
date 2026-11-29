# Build the same dashboard in Tableau

I could not open Tableau in my environment, so these steps and calculated fields were written carefully but **not run inside Tableau**.

## 1. Connect
Data > Text file: `data/merged/master_state_quarter.csv` (and `master_district_quarter.csv` as a second source). Set `quarter_start` to Date. Right-click `state` > Geographic Role > **State/Province**; `district` > **County**. Tableau India maps sometimes need a few name fixes; Edit Locations if a state shows "unknown".

## 2. Calculated fields
```
Avg Ticket        SUM([transaction_amount_inr]) / SUM([transaction_count])
Txns per User     SUM([transaction_count]) / [Users (period end)]

// Users are a running total. Use the latest quarter inside the current filter, never SUM across quarters.
Users (period end)
SUM(IF [quarter_start] = { MAX([quarter_start]) } THEN [registered_user_counts] END)

Value YoY %       (SUM([transaction_amount_inr]) - LOOKUP(SUM([transaction_amount_inr]), -4))
                  / ABS(LOOKUP(SUM([transaction_amount_inr]), -4))      // table calc, compute along quarter_start
Value QoQ %       (SUM([transaction_amount_inr]) - LOOKUP(SUM([transaction_amount_inr]), -1))
                  / ABS(LOOKUP(SUM([transaction_amount_inr]), -1))
```
CAGR (put Year on Rows, add as a table calc):
```
POWER( SUM([transaction_amount_inr]) / LOOKUP(SUM([transaction_amount_inr]), FIRST()), 1 / INDEX() - 1 ) - 1
```
(Read the last row for 2018 to 2022.) Add the `{ MAX(...) }` context filter carefully: make Year/Quarter filters **Add to Context**.

## 3. Sheets and dashboard
1. **Map**: double-click `state`; Color = SUM(transaction_amount_inr); Tooltip with count, users, ticket.
2. **Top states / districts**: bar chart, sorted desc, Top 10 filter (use a parameter to let users pick 5/10/15/20).
3. **Trend**: `period` columns, value bars, YoY % as a line (dual axis).
4. **KPI cards**: text sheets for the six measures.
5. **Dashboard**: place the sheets, show filters as **Single Value (dropdown)** for Year, Quarter, State, Payment type (needs `state_transaction_type.csv`), Brand (`state_device_brand.csv`). Use Dashboard Actions > Filter so clicking the map filters the rest. Parameters + a calculated field (CASE) give a Metric dropdown.
6. Publish to Tableau Public for a shareable link.

Remember: brand data in the source stops at 2022 Q1, and district data has no transaction-type split.
