# Metric Definitions and Interpretation Guide

This guide explains the six dashboard metrics and the source-data constraints that matter when interpreting PhonePe Pulse trends. The dashboard covers 2018 Q1–2022 Q4 and is an independent analysis, not an official PhonePe product.

## Dashboard metrics

| Metric | Meaning | Interpretation note |
|---|---|---|
| Transaction value | Total transaction amount for the selected geography, period, and available filters | A monetary total; do not confuse it with transaction count or PhonePe revenue. |
| Transactions | Number of transactions in the selected slice | A volume measure, not a measure of unique customers. |
| Registered users | Reported registered-user count | A running total/stock. Use the period's snapshot; never sum it across quarters. |
| Average ticket size | Transaction value divided by transaction count | An average amount per transaction; changes can reflect mix as well as behaviour. |
| Transactions per user | Transactions relative to registered users | A ratio, not a count of active users. Registered users are not necessarily active users in that quarter. |
| Value per user | Transaction value relative to registered users | A derived ratio using registered users, not a measure of revenue earned by PhonePe. |

## Time and growth comparisons

- The dashboard supports quarter and year selection, with growth views for YoY or QoQ comparisons.
- A growth rate needs a valid earlier comparison period. When no earlier period exists, the dashboard leaves a gap rather than reporting zero or infinity.
- CAGR summarises change over a defined span; it should not hide volatility between the endpoints.
- Very small starting values can produce unstable percentage growth. The dashboard excludes tiny bases from fastest-riser ranking.

## Geography and source coverage

- State and district views are based on the included map boundaries and geographic matching report.
- District boundaries are approximate and based on 2011-era boundaries with updates. They are not survey-grade boundaries.
- The README reports 718 of 732 districts matched to boundaries (94.6% of value); unmatched records are documented in data/GEO_MATCH_REPORT.txt.
- Some smaller territories are represented as one mapped area; district-level values remain available in rankings and tables.
- District data does not provide a payment-type split. The dashboard indicates when a selected filter cannot be applied.

## Important source-data constraints

- The included data ends at 2022 Q4. Do not append newer public PhonePe data without reconciling its changed categories and amount fields.
- Brand data ends at 2022 Q1. Later periods use the latest available snapshot and the dashboard indicates this.
- Registered users are cumulative snapshots, not quarterly additions.
- The dataset does not identify unique active users, so per-user metrics must not be described as active-user engagement.
- Transaction value is not PhonePe's revenue, profit, or merchant settlement amount.

## Reporting checklist

Before sharing a chart or conclusion:

1. State the selected time range, geography, metric, and filters.
2. Confirm that the selected filter is supported by the chosen geographic level.
3. Treat registered users as a running total, not a quarterly flow.
4. Distinguish transaction value from platform revenue.
5. Note the 2022 Q4 data end date and the earlier cutoff for brand data.
6. Disclose map matching and boundary limitations for district-level claims.
7. Describe trends as patterns in the published dataset, not causal explanations.

---

*Documentation-only guide based on the repository README and its documented data-validation constraints. It does not change dashboard code, source CSVs, merged data, or map assets.*