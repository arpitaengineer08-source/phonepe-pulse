#!/usr/bin/env python3
"""
Builds the map boundaries used by the dashboard.
  assets/geo.js            state boundaries  (36 states / UTs)
  assets/geo_districts.js  district boundaries, matched to the district names in the CSVs
  data/india_states.geojson, data/GEO_MATCH_REPORT.txt
Source boundaries: udit-001/india-maps-data (downloaded once; cached in data/source_geo/).
Needs: pip install shapely pandas
"""
import json, re, difflib, urllib.request
from pathlib import Path
import pandas as pd
from shapely.geometry import shape, mapping
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "source_geo" / "india.geojson"
URL = "https://raw.githubusercontent.com/udit-001/india-maps-data/main/geojson/india.geojson"
if not SRC.exists():
    SRC.parent.mkdir(parents=True, exist_ok=True)
    print("downloading boundaries ..."); urllib.request.urlretrieve(URL, SRC)
g = json.load(open(SRC))

def slug(n): return n.lower().replace(" and ", " & ").replace(" ", "-")
def disp_state(s): return s.replace("-&-", " & ").replace("-", " ").title()
def norm(s):
    s = s.lower().replace("&", "and"); s = re.sub(r"\bdistrict\b", "", s); s = re.sub(r"[^a-z0-9 ]", "", s)
    return re.sub(r"\s+", " ", s).strip()
def disp_dist(n): return re.sub(r"\s+district$", "", n.strip(), flags=re.I).title()
def rnd(c): return round(c, 2) if isinstance(c, (int, float)) else [rnd(x) for x in c]
def pt(geom):
    parts = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
    p = max(parts, key=lambda x: x.area).representative_point(); return round(p.x, 2), round(p.y, 2)

# ---------- states ----------
st_geoms = {}
for f in g["features"]:
    st_geoms.setdefault(f["properties"]["st_nm"], []).append(shape(f["geometry"]).buffer(0))
state_feats = []
for st, geoms in st_geoms.items():
    u = unary_union(geoms).simplify(0.02, preserve_topology=True); cx, cy = pt(u)
    sid = slug(st)
    geo = mapping(u); geo["coordinates"] = rnd(geo["coordinates"])
    state_feats.append({"type": "Feature", "properties": {"id": sid, "name": disp_state(sid), "cx": cx, "cy": cy}, "geometry": geo})
states_fc = {"type": "FeatureCollection", "features": state_feats}
(ROOT / "data" / "india_states.geojson").write_text(json.dumps(states_fc, separators=(",", ":")))
(ROOT / "assets" / "geo.js").write_text("window.PP_GEO=" + json.dumps(states_fc, separators=(",", ":")) + ";", encoding="utf-8")

# ---------- districts ----------
# Names that differ between the CSVs and the boundary file (each checked by hand)
ALIAS = {
 ("andhra-pradesh","ysr"):"ysr kadapa", ("bihar","pashchim champaran"):"west champaran", ("bihar","purbi champaran"):"east champaran",
 ("bihar","kaimur bhabua"):"kaimur", ("chhattisgarh","korea"):"koriya", ("chhattisgarh","dantewada"):"dakshin bastar dantewada",
 ("chhattisgarh","kanker"):"uttar bastar kanker", ("gujarat","the dangs"):"dang", ("gujarat","dohad"):"dahod", ("gujarat","kachchh"):"kutch",
 ("haryana","mewat"):"nuh", ("jammu-&-kashmir","poonch"):"punch", ("ladakh","leh ladakh"):"leh", ("madhya-pradesh","east nimar"):"khandwa",
 ("odisha","baleshwar"):"balasore", ("odisha","sonepur"):"subarnapur", ("sikkim","south"):"south sikkim", ("sikkim","west"):"west sikkim",
 ("sikkim","east"):"east sikkim", ("sikkim","north"):"north sikkim", ("uttar-pradesh","kheri"):"lakhimpur kheri",
 ("west-bengal","south twenty four parganas"):"south 24 parganas", ("west-bengal","north twenty four parganas"):"north 24 parganas",
 ("west-bengal","koch bihar"):"cooch behar",
}
NO_FUZZY = {("chhattisgarh","korea"), ("arunachal-pradesh","dibang valley")}   # fuzzy would pick a DIFFERENT district

polys = {}
for f in g["features"]:
    p = f["properties"]
    if "district" in p:
        polys.setdefault(slug(p["st_nm"]), {}).setdefault(norm(p["district"]), []).append(shape(f["geometry"]).buffer(0))

mt = pd.read_csv(ROOT / "data" / "source_csv" / "map_transaction.csv")
last = mt[mt.year == mt.year.max()].groupby(["states", "district"]).amount.sum()
total_val = last.sum()
dist_out, report, matched_val, n_total, n_match = {}, [], 0.0, 0, 0
for (st, d), val in last.items():
    n_total += 1; n = norm(d); P = polys.get(st, {}); key = None; how = ""
    if (st, n) in ALIAS and ALIAS[(st, n)] in P: key, how = ALIAS[(st, n)], "alias"
    elif n in P: key, how = n, "exact"
    elif (st, n) not in NO_FUZZY:
        m = difflib.get_close_matches(n, list(P), n=1, cutoff=0.78)
        if m: key, how = m[0], "fuzzy"
    if key is None:
        report.append(f"NO BOUNDARY  {st:18s} {d}  ({val/total_val*100:.2f}% of latest-year value)"); continue
    n_match += 1; matched_val += val
    if how == "fuzzy": report.append(f"fuzzy match  {st:18s} {d}  ->  {key}")
    u = unary_union(polys[st][key]).simplify(0.012, preserve_topology=True)
    if u.is_empty: continue
    cx, cy = pt(u); geo = mapping(u); geo["coordinates"] = rnd(geo["coordinates"])
    dist_out.setdefault(disp_state(st), []).append({"type": "Feature", "properties": {"name": disp_dist(d), "cx": cx, "cy": cy}, "geometry": geo})
(ROOT / "assets" / "geo_districts.js").write_text("window.PP_DGEO=" + json.dumps(dist_out, separators=(",", ":")) + ";", encoding="utf-8")
head = [f"districts in data: {n_total} | drawn on map: {n_match} | value covered: {matched_val/total_val*100:.1f}%",
        "Boundaries date from the 2011 census with later updates, so districts created after that are drawn as part of their parent or not at all.", ""]
(ROOT / "data" / "GEO_MATCH_REPORT.txt").write_text("\n".join(head + sorted(report)), encoding="utf-8")
print("\n".join(head)); print(len(report), "notes written to data/GEO_MATCH_REPORT.txt")
