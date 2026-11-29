#!/usr/bin/env python3
"""
PhonePe Pulse - data preparation
Reads the six pre-processed CSVs, validates them, merges them and writes
  assets/data.js          -> compact data bundle used by the dashboard
  data/merged/*.csv       -> clean, merged tables ready for Tableau / Power BI
  data/VALIDATION.txt     -> reconciliation report
Run:  python scripts/prepare_data.py      (needs: pandas)
The dashboard itself does NOT need Python - assets/data.js is already built.
"""
import json, re, sys
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "data" / "source_csv", ROOT / "data" / "merged"
OUT.mkdir(parents=True, exist_ok=True)
log = []
def say(*a):
    s = " ".join(str(x) for x in a); print(s); log.append(s)

def load(name):
    df = pd.read_csv(SRC / f"{name}.csv")
    df = df.drop(columns=[c for c in df.columns if c.startswith("Unnamed")])
    for c in df.select_dtypes(include=["object", "string"]).columns:
        df[c] = df[c].astype(str).str.strip()
    return df

at, au = load("aggregated_transaction"), load("aggregated_user")
mt, mu = load("map_transaction"), load("map_user")
tt, tu = load("top_transaction"), load("top_user")

def disp_state(slug): return slug.replace("-&-", " & ").replace("-", " ").title()
def disp_dist(n):
    n = re.sub(r"\s+district$", "", n.strip(), flags=re.I)
    return n.title()

# ---------- 1. structural checks ------------------------------------------------
say("== STRUCTURAL CHECKS ==")
for n, d in [("aggregated_transaction", at), ("aggregated_user", au), ("map_transaction", mt),
             ("map_user", mu), ("top_transaction", tt), ("top_user", tu)]:
    say(f"{n:24s} rows={len(d):6d} nulls={int(d.isna().sum().sum())} dup_rows={int(d.duplicated().sum())}")

states = sorted(at.states.unique())
assert len(states) == 36, "expected 36 states / UTs"
for n, d in [("au", au), ("mt", mt), ("mu", mu), ("tt", tt), ("tu", tu)]:
    assert set(d.states) == set(states), f"state list mismatch in {n}"
S = {s: i for i, s in enumerate(states)}

periods = sorted(set(zip(at.year, at.quarter)))
assert len(periods) == 20 and periods[0] == (2018, 1) and periods[-1] == (2022, 4), periods
P = {p: i for i, p in enumerate(periods)}
types = sorted(at.trans_type.unique())
brands = sorted(au.brand.unique())
say("states", len(states), "| quarters", len(periods), "| types", types)
say("brands", len(brands))

# geo names must match
geo = json.load(open(ROOT / "data" / "india_states.geojson"))
geo_ids = {f["properties"]["id"] for f in geo["features"]}
assert geo_ids == set(states), f"geo/csv mismatch: {geo_ids ^ set(states)}"
say("GeoJSON <-> CSV state names: all 36 match")

# ---------- 2. build arrays -----------------------------------------------------
NQ, NT, NB = len(periods), len(types), len(brands)
txC = [[0] * (NQ * NT) for _ in states]
txA = [[0.0] * (NQ * NT) for _ in states]
for r in at.itertuples():
    k = P[(r.year, r.quarter)] * NT + types.index(r.trans_type)
    txC[S[r.states]][k] += int(r.trans_counts)
    txA[S[r.states]][k] += float(r.amount)
txA = [[round(v) for v in row] for row in txA]

# districts: outer-join map_transaction and map_user (they differ by 4 rows)
mt["district"] = mt.district.map(disp_dist); mu["district"] = mu.district.map(disp_dist)
dd = mt.merge(mu, on=["states", "year", "quarter", "district"], how="outer")
only_users = int(dd.trans_counts.isna().sum()); only_tx = int(dd.registered_user_counts.isna().sum())
say(f"district join: {len(dd)} rows | users-only rows {only_users} | txn-only rows {only_tx} (zero-filled)")
dd = dd.fillna({"trans_counts": 0, "amount": 0, "registered_user_counts": 0})
assert not dd.duplicated(["states", "year", "quarter", "district"]).any()
dists, dkey = [], {}
for r in dd.itertuples():
    key = (r.states, r.district)
    if key not in dkey:
        dkey[key] = len(dists)
        dists.append({"s": S[r.states], "n": r.district, "c": [0] * NQ, "a": [0] * NQ, "u": [0] * NQ})
    d = dists[dkey[key]]; q = P[(r.year, r.quarter)]
    d["c"][q] = int(r.trans_counts); d["a"][q] = round(float(r.amount)); d["u"][q] = int(r.registered_user_counts)
say("districts:", len(dists))

# state users = sum of district registered users (equals aggregated_user totals - verified below)
users = [[0] * NQ for _ in states]
for r in mu.itertuples():
    users[S[r.states]][P[(r.year, r.quarter)]] += int(r.registered_user_counts)

brandU = [[0] * (NQ * NB) for _ in states]
for r in au.itertuples():
    brandU[S[r.states]][P[(r.year, r.quarter)] * NB + brands.index(r.brand)] += int(r.user_counts)
brand_q = sorted({P[(y, q)] for y, q in zip(au.year, au.quarter)})
say(f"brand data available for quarter index {brand_q[0]}..{brand_q[-1]} "
    f"({periods[brand_q[0]]} to {periods[brand_q[-1]]})  -> later quarters have NO brand data in the source")

# ---------- 3. reconciliation ---------------------------------------------------
say("\n== RECONCILIATION ==")
a1 = at.groupby(["states", "year", "quarter"])[["trans_counts", "amount"]].sum()
a2 = mt.groupby(["states", "year", "quarter"])[["trans_counts", "amount"]].sum()
j = a1.join(a2, rsuffix="_map", how="outer").fillna(0)
cnt_gap = (j.trans_counts - j.trans_counts_map).abs(); amt_gap = (j.amount - j.amount_map).abs()
say(f"aggregated vs map transactions: max count gap={int(cnt_gap.max())}, max amount gap={amt_gap.max():.2f}, "
    f"state-quarters with any gap={int((cnt_gap > 0).sum())}")
u1 = au.groupby(["states", "year", "quarter"]).user_counts.sum()
u2 = mu.groupby(["states", "year", "quarter"]).registered_user_counts.sum()
uj = pd.concat([u1, u2], axis=1).dropna()
say(f"aggregated_user vs map_user totals: max gap={int((uj.iloc[:,0]-uj.iloc[:,1]).abs().max())}")
tt["d2"] = tt.district.map(disp_dist)
miss = tt.merge(mt[["states", "year", "quarter", "district"]], left_on=["states", "year", "quarter", "d2"],
                right_on=["states", "year", "quarter", "district"], how="left", indicator=True)
say(f"top_transaction rows found in map_transaction: {(miss._merge=='both').mean()*100:.1f}% "
    f"(top_* tables are ranked subsets of map_*, so the dashboard ranks from the complete map tables)")

# ---------- 4. write dashboard bundle ------------------------------------------
data = {
    "meta": {"first": "2018 Q1", "last": "2022 Q4", "brandLast": brand_q[-1], "built": pd.Timestamp.now().strftime("%Y-%m-%d")},
    "quarters": [{"y": int(y), "q": int(q), "l": f"{y} Q{q}"} for y, q in periods],
    "states": [{"id": s, "name": disp_state(s)} for s in states],
    "types": types, "brands": brands,
    "txC": txC, "txA": txA, "users": users, "brandU": brandU, "dists": dists,
}
(ROOT / "assets" / "data.js").write_text("window.PP_DATA=" + json.dumps(data, separators=(",", ":")) + ";", encoding="utf-8")
# assets/geo.js and geo_districts.js are produced by scripts/build_geo.py

# ---------- 5. merged CSVs for Tableau / Power BI -------------------------------
ms = at.groupby(["states", "year", "quarter"], as_index=False)[["trans_counts", "amount"]].sum()
ms = ms.merge(u2.reset_index(), on=["states", "year", "quarter"], how="left")
def add_dates(df):
    df["quarter_start"] = pd.to_datetime(dict(year=df.year, month=(df.quarter - 1) * 3 + 1, day=1)).dt.strftime("%Y-%m-%d")
    df["period"] = df.year.astype(str) + " Q" + df.quarter.astype(str)
    return df
ms = add_dates(ms)
ms["state"] = ms.states.map(disp_state)
ms["avg_ticket_size"] = (ms.amount / ms.trans_counts).round(2)
ms["txn_per_user"] = (ms.trans_counts / ms.registered_user_counts).round(3)
ms = ms.rename(columns={"trans_counts": "transaction_count", "amount": "transaction_amount_inr"})
ms[["state", "year", "quarter", "quarter_start", "period", "transaction_count", "transaction_amount_inr", "registered_user_counts",
    "avg_ticket_size", "txn_per_user"]].to_csv(OUT / "master_state_quarter.csv", index=False)
dd = add_dates(dd)
dd["state"] = dd.states.map(disp_state)
dd.rename(columns={"trans_counts": "transaction_count", "amount": "transaction_amount_inr"})[
    ["state", "district", "year", "quarter", "quarter_start", "period", "transaction_count", "transaction_amount_inr", "registered_user_counts"]
].to_csv(OUT / "master_district_quarter.csv", index=False)
x = at.copy(); x["state"] = x.states.map(disp_state)
x.rename(columns={"trans_counts": "transaction_count", "amount": "transaction_amount_inr", "trans_type": "transaction_type"})[
    ["state", "year", "quarter", "transaction_type", "transaction_count", "transaction_amount_inr"]
].to_csv(OUT / "state_transaction_type.csv", index=False)
y = au.copy(); y["state"] = y.states.map(disp_state)
y.rename(columns={"user_counts": "registered_users", "percentage": "share_of_state_users"})[
    ["state", "year", "quarter", "brand", "registered_users", "share_of_state_users"]
].to_csv(OUT / "state_device_brand.csv", index=False)
say("\nwrote assets/data.js and data/merged/*.csv")
(ROOT / "data" / "VALIDATION.txt").write_text("\n".join(log), encoding="utf-8")
