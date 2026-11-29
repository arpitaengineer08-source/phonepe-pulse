# Build the same dashboard in Power BI Desktop

I could not open Power BI in my environment, so these steps and measures were written carefully but **not run inside Power BI**. If a measure errors, check the table and column names first.

## 1. Load data
Get Data > Text/CSV, load from `data/merged/`:
- `master_state_quarter.csv` (table name **Master**)
- `master_district_quarter.csv` (**District**)
- `state_transaction_type.csv` (**TxnType**), `state_device_brand.csv` (**Brand**)

Set `quarter_start` to **Date** type. Set `state` to Data category **State or Province**; set `district` to **County**.

## 2. Date table (needed for year-on-year)
Modeling > New table:
```
Calendar = ADDCOLUMNS(CALENDAR(DATE(2018,1,1), DATE(2022,12,31)),
    "Year", YEAR([Date]), "Quarter", "Q" & QUARTER([Date]), "Period", YEAR([Date]) & " Q" & QUARTER([Date]))
```
Mark as date table. Relationship: `Calendar[Date]` 1 to many `Master[quarter_start]` (and `District[quarter_start]`, `TxnType`, `Brand` if you add the same column).

## 3. Measures (table Master)
```
Transactions = SUM(Master[transaction_count])
Payment Value = SUM(Master[transaction_amount_inr])
Avg Ticket = DIVIDE([Payment Value], [Transactions])

-- Registered users are a running total: use the LAST quarter in the current filter, never SUM across quarters
Users (period end) =
VAR lastQ = MAX(Master[quarter_start])
RETURN CALCULATE(SUM(Master[registered_user_counts]), Master[quarter_start] = lastQ)

Txns per User = DIVIDE([Transactions], [Users (period end)])

Payment Value YoY % =
VAR prev = CALCULATE([Payment Value], SAMEPERIODLASTYEAR(Calendar[Date]))
RETURN IF(prev > 0, DIVIDE([Payment Value] - prev, prev))

Transactions QoQ % =
VAR prev = CALCULATE([Transactions], DATEADD(Calendar[Date], -1, QUARTER))
RETURN IF(prev > 0, DIVIDE([Transactions] - prev, prev))

Value CAGR 2018-2022 =
VAR v0 = CALCULATE([Payment Value], ALL(Calendar), Calendar[Year] = 2018)
VAR v1 = CALCULATE([Payment Value], ALL(Calendar), Calendar[Year] = 2022)
RETURN IF(v0 > 0, POWER(DIVIDE(v1, v0), 1/4) - 1)
```

## 4. Visuals (matches this dashboard)
- **Filled map**: Location = `Master[state]`, Color saturation = `[Payment Value]`. Put slicers for Year, Quarter, State.
- **Cards**: Payment Value, Transactions, Users (period end), Avg Ticket, Txns per User, CAGR.
- **Bar**: top 10 states by `[Payment Value]` (Top N filter). Same with `District[district]`.
- **Line/column**: `Calendar[Period]` by `[Transactions]`, with `[Payment Value YoY %]` on a second chart.
- **Donut**: `TxnType[transaction_type]` by transaction_count.
- Dropdown slicers (set style to Dropdown): Year, Quarter, State, Transaction type, Brand, plus field parameters for the metric.

Remember: brand data in the source stops at 2022 Q1, and district data has no transaction-type split.
