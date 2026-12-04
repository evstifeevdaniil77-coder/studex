#!/usr/bin/env python3
"""
Studex ML Engine (v2)
---------------------
1. Module A (MMT — 808 programs from dataset_mmt_2026.xlsx):
   - Honest multi-factor competition modeling (`competition_index` in [0.0, 1.0])
     from real admission plan features: seat scarcity `1 / log1p(total_places)`,
     tuition basis (budget vs contract), contract affordability demand,
     institutional level (ВУЗ vs Колледж), city (Душанбе/Хуҷанд vs regional),
     and high-demand specialty domains (Medicine, IT, Finance, Law).
   - Hybrid vector similarity matrix combining character/word TF-IDF on specialty
     names with normalized structured features (cluster, city, level, price)
     to recommend Top-4 `similar_programs`, prioritizing lower-competition backups.
2. Module B (World Universities — world_universities_10000_en.xlsx + OpenAlex API):
   - Filters out non-degree research institutes, hospitals, ministries, and labs.
   - K-Means (k=3) scientometric clustering on log1p(works, citations) + StandardScaler.
   - Enriches Top-1500 universities with real academic faculties/fields via batch
     requests to the open OpenAlex Institutions API (`topics` / `topic_share` / `x_concepts`),
     cached locally in `openalex_topics_cache.json`.

Outputs:
  - public/data/mmt_ml.json
  - public/data/world_ml.json
  - public/data/uni_contacts.json
  - openalex_topics_cache.json
"""

from __future__ import annotations

import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd
from scipy import sparse
from sklearn.cluster import KMeans
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import OneHotEncoder, StandardScaler

ROOT = Path(__file__).resolve().parent
OUT_DIR = ROOT / "public" / "data"
OPENALEX_CACHE_PATH = ROOT / "openalex_topics_cache.json"
TOP_ENRICH_COUNT = 1500

NON_DEGREE_RX = re.compile(
    r"\b(?:"
    r"national institute of|"
    r"national institute for|"
    r"research institute|"
    r"academy of sciences|"
    r"hospital|"
    r"medical center|"
    r"laboratory|"
    r"observatory|"
    r"ministry of|"
    r"agency|"
    r"foundation|"
    r"consortium|"
    r"museum|"
    r"center for|"
    r"centre for|"
    r"institut für|"
    r"zentrum"
    r")\b",
    re.IGNORECASE,
)

DEGREE_INSTITUTE_WHITELIST_RX = re.compile(
    r"(?:"
    r"institute of technology|"
    r"karolinska institutet|"
    r"\beth\b|"
    r"eidgenössische technische hochschule|"
    r"polytechnic institute|"
    r"institute of science and technology"
    r")",
    re.IGNORECASE,
)

HIGH_DEMAND_MMT_RX = re.compile(
    r"(?:"
    r"тиб|муолиҷа|дандон|дорусоз|педиатр|фарматс|"
    r"барномасоз|иттилоот|компютер|амнияти|рақамӣ|шабака|web|"
    r"молия|қарз|бонк|иқтисод|"
    r"ҳуқуқ|дипломат|байналмилал"
    r")",
    re.IGNORECASE,
)

FIELD_LABELS = {
    "it": "IT и инженерия",
    "business": "Бизнес и финансы",
    "medicine": "Медицина",
    "law": "Право и политика",
    "humanities": "Гуманитарные и дизайн",
}

NAME_MAJOR_PATTERNS = {
    "it": re.compile(
        r"\b(technology|polytechnic|engineering|technical|informatics|computer|mining|aviation|telecommunications)\b"
        r"|eidgenössische technische|eth zürich|\bmit\b",
        re.IGNORECASE,
    ),
    "business": re.compile(
        r"\b(business|economics|finance|financial|management|commerce|trade|accounting|banking)\b",
        re.IGNORECASE,
    ),
    "medicine": re.compile(
        r"\b(medic|health|pharma|dental|nursing|clinical|biomed|veterinary)",
        re.IGNORECASE,
    ),
    "law": re.compile(
        r"\b(law|legal|diploma|international relations|public policy|governance|political)\b",
        re.IGNORECASE,
    ),
    "humanities": re.compile(
        r"\b(art|arts|design|music|conservatory|humanities|languages|linguistics|philology|architecture|film|media|pedagog|education)",
        re.IGNORECASE,
    ),
}


def resolve_dataset(filename: str) -> Path:
    candidates = [ROOT / filename, ROOT / "data" / filename]
    for p in candidates:
        if p.exists():
            return p
    raise FileNotFoundError(
        f"Dataset not found: {filename} (checked: {', '.join(str(c) for c in candidates)})"
    )


def clean_str(val) -> str:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return ""
    return str(val).strip()


def short_openalex_id(raw_id: str) -> str:
    s = clean_str(raw_id)
    if "/" in s:
        s = s.rstrip("/").split("/")[-1]
    return s.upper()


# ---------------------------------------------------------------------------
# MODULE A: MMT 2026 Competition Index & Hybrid TF-IDF Recommender
# ---------------------------------------------------------------------------
def run_mmt_module(contacts_records: list[dict] | None = None) -> list[dict]:
    mmt_path = resolve_dataset("dataset_mmt_2026.xlsx")
    df = pd.read_excel(mmt_path, sheet_name="Специальности_2026")

    df["total_places"] = (
        pd.to_numeric(df["vacant_seats"], errors="coerce").fillna(1).clip(lower=1).astype(int)
    )
    df["price_tjs"] = pd.to_numeric(df["price_tjs"], errors="coerce").fillna(0.0)
    df["specialty_clean"] = df["specialty"].apply(clean_str)
    df["university_clean"] = df["university"].apply(clean_str)
    df["city_clean"] = df["city"].apply(clean_str)
    df["level_clean"] = df["level"].apply(clean_str)
    df["study_form_clean"] = df["study_form"].apply(clean_str)
    df["tuition_type_clean"] = df["tuition_type"].apply(lambda v: clean_str(v).lower())
    df["cluster_int"] = pd.to_numeric(df["cluster"], errors="coerce").fillna(1).astype(int)

    # Contact lookup by institution name
    contact_by_name: dict[str, dict] = {}
    for c in contacts_records or []:
        key = c["name"].lower().strip()
        if key and key not in contact_by_name:
            contact_by_name[key] = c

    # 1. Honest Competition Index [0.0, 1.0] from real columns:
    #    - seat scarcity: 1 / log1p(total_places)
    #    - basis: budget vs contract
    #    - contract affordability demand: cheaper contract -> higher demand
    #    - location & institutional prestige: Душанбе + ВУЗ + high-demand fields
    places = df["total_places"].to_numpy(dtype=float)
    raw_scarcity = 1.0 / np.log1p(places)
    sc_min, sc_max = float(raw_scarcity.min()), float(raw_scarcity.max())
    seat_scarcity = (raw_scarcity - sc_min) / max(sc_max - sc_min, 1e-6)

    prices = df["price_tjs"].to_numpy(dtype=float)
    contract_prices = prices[prices > 0]
    max_contract_price = float(np.percentile(contract_prices, 98)) if len(contract_prices) else 10000.0
    max_contract_price = max(max_contract_price, 1.0)

    competition_indices: list[float] = []
    chance_scores: list[float] = []
    verdicts: list[str] = []
    badge_types: list[str] = []

    for i in range(len(df)):
        t_type = df["tuition_type_clean"].iat[i]
        level = df["level_clean"].iat[i]
        city = df["city_clean"].iat[i]
        spec = df["specialty_clean"].iat[i]
        uni = df["university_clean"].iat[i]
        cluster_id = int(df["cluster_int"].iat[i])
        p_val = float(prices[i])
        n_places = int(places[i])

        # Tuition basis factor
        is_budget = t_type == "budget"
        tuition_factor = 1.0 if is_budget else 0.24

        # Price demand factor (for contract, lower tuition attracts more applicants)
        if is_budget or p_val <= 0:
            price_demand = 1.0
        else:
            price_demand = 1.0 - float(np.clip(p_val / max_contract_price, 0.0, 1.0))

        # Location, institution level, and specialty demand factor
        loc_score = 0.0
        if city == "Душанбе":
            loc_score += 0.38
        elif city in ("Хуҷанд", "Бохтар", "Кӯлоб"):
            loc_score += 0.18
        else:
            loc_score += 0.06

        if level == "ВУЗ":
            loc_score += 0.30
        if "донишгоҳи миллии" in uni.lower() or "тиббии" in uni.lower() or "ломоносов" in uni.lower():
            loc_score += 0.14
        if cluster_id == 5 or HIGH_DEMAND_MMT_RX.search(spec):
            loc_score += 0.24
        loc_status_factor = float(np.clip(loc_score, 0.0, 1.0))

        comp_raw = (
            0.35 * float(seat_scarcity[i])
            + 0.31 * tuition_factor
            + 0.14 * price_demand
            + 0.20 * loc_status_factor
        )
        if is_budget and n_places <= 4:
            comp_raw = min(0.95, comp_raw + 0.08)

        comp_idx = round(float(np.clip(comp_raw, 0.06, 0.95)), 3)
        chance = round(float(np.clip((1.0 - comp_idx) * 100.0, 5.0, 94.0)), 1)

        competition_indices.append(comp_idx)
        chance_scores.append(chance)

        if comp_idx >= 0.62:
            verdicts.append("Высокий конкурс")
            badge_types.append("high_comp")
        elif comp_idx >= 0.37:
            verdicts.append("Средний конкурс")
            badge_types.append("medium_comp")
        else:
            verdicts.append("Высокий шанс")
            badge_types.append("high_chance")

    # 2. Hybrid Feature Matrix for Similar Programs Recommender:
    #    char_wb TF-IDF on specialty + normalized structured features (cluster, city, level, price)
    char_vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 4), min_df=1, sublinear_tf=True)
    X_text = char_vec.fit_transform(df["specialty_clean"].tolist())  # L2-normalized

    ohe = OneHotEncoder(sparse_output=True, handle_unknown="ignore")
    X_cat = ohe.fit_transform(df[["cluster_int", "city_clean", "level_clean"]])

    # Weight structured features cleanly relative to unit-norm TF-IDF vector
    n_clusters = len(df["cluster_int"].unique())
    n_cities = len(df["city_clean"].unique())
    n_levels = len(df["level_clean"].unique())
    cat_weights = np.array(
        [0.42] * n_clusters + [0.14] * n_cities + [0.16] * n_levels,
        dtype=float,
    )
    X_cat_weighted = X_cat.multiply(cat_weights)

    eff_prices = np.where(df["tuition_type_clean"] == "budget", 0.0, prices)
    price_scaled = (eff_prices / max_contract_price).reshape(-1, 1) * 0.15
    X_hybrid = sparse.hstack([X_text, X_cat_weighted, sparse.csr_matrix(price_scaled)], format="csr")

    hybrid_sim_matrix = cosine_similarity(X_hybrid)
    text_sim_matrix = cosine_similarity(X_text)

    # 3. Build base records
    base_records: list[dict] = []
    for i, row in df.iterrows():
        price_num = float(row["price_tjs"])
        price_clean = int(price_num) if price_num.is_integer() else round(price_num, 2)
        uni_name = clean_str(row["university"])
        contact = contact_by_name.get(uni_name.lower(), {})
        total_places = int(row["total_places"])

        rec = {
            "combo_id": int(row["combo_id"]),
            "level": clean_str(row["level"]),
            "cluster": int(row["cluster_int"]),
            "code": clean_str(row["code"]),
            "specialty": clean_str(row["specialty"]),
            "university": uni_name,
            "city": clean_str(row["city"]),
            "study_form": clean_str(row["study_form"]),
            "tuition_type": clean_str(row["tuition_type"]).lower(),
            "price_tjs": price_clean,
            "language": clean_str(row["language"]),
            "total_places": total_places,
            "vacant_seats": total_places,
            "competition_index": competition_indices[i],
            "chance_score": chance_scores[i],
            "ml_verdict": verdicts[i],
            "ml_badge_type": badge_types[i],
        }
        if contact.get("address"):
            rec["inst_address"] = contact["address"]
        if contact.get("phone"):
            rec["inst_phone"] = contact["phone"]
        base_records.append(rec)

    # 4. Select Top-4 similar alternatives per program, favoring lower-competition options
    comp_arr = np.array(competition_indices, dtype=float)
    for i in range(len(base_records)):
        h_sims = hybrid_sim_matrix[i].copy()
        t_sims = text_sim_matrix[i].copy()
        h_sims[i] = -1.0

        curr_comp = comp_arr[i]
        comp_relief = np.maximum(0.0, curr_comp - comp_arr)  # >0 when candidate j has lower competition

        # Candidate pool: top-20 most similar programs by hybrid similarity,
        # re-ranked with a gentle bonus for lower competition so realistic backups rise into Top-4
        pool_idx = np.argsort(h_sims)[::-1][:20]
        scored_pool = []
        for idx in pool_idx:
            j = int(idx)
            sim_val = float(h_sims[j])
            relief_bonus = 0.14 * float(comp_relief[j]) if sim_val >= 0.32 else 0.0
            rank_score = sim_val + relief_bonus
            scored_pool.append((rank_score, j))
        scored_pool.sort(key=lambda x: x[0], reverse=True)

        similar: list[dict] = []
        seen_specs_unis: set[tuple[str, str, str]] = set()
        for _, j in scored_pool:
            other = base_records[j]
            dedup_key = (other["specialty"], other["university"], other["tuition_type"])
            if dedup_key in seen_specs_unis:
                continue
            seen_specs_unis.add(dedup_key)

            display_sim = int(round(float(np.clip(0.55 * t_sims[j] + 0.45 * h_sims[j], 0.15, 0.99)) * 100))
            less_comp = bool(other["competition_index"] < curr_comp - 0.03)
            similar.append(
                {
                    "combo_id": other["combo_id"],
                    "cluster": other["cluster"],
                    "code": other["code"],
                    "level": other["level"],
                    "specialty": other["specialty"],
                    "university": other["university"],
                    "city": other["city"],
                    "study_form": other["study_form"],
                    "tuition_type": other["tuition_type"],
                    "price_tjs": other["price_tjs"],
                    "total_places": other["total_places"],
                    "vacant_seats": other["vacant_seats"],
                    "competition_index": other["competition_index"],
                    "chance_score": other["chance_score"],
                    "less_competitive": less_comp,
                    "similarity_pct": display_sim,
                }
            )
            if len(similar) >= 4:
                break

        base_records[i]["similar_programs"] = similar

    return base_records


# ---------------------------------------------------------------------------
# MODULE B: World Universities K-Means + OpenAlex Topics Enrichment (Top-1500)
# ---------------------------------------------------------------------------
def classify_openalex_topics(inst_payload: dict, uni_name: str = "") -> tuple[list[str], list[str]]:
    """
    Maps OpenAlex `topics`, `topic_share`, and `x_concepts` (plus institution name signals)
    into Studex field slugs (`it`, `business`, `medicine`, `law`, `humanities`) and top topic names.
    """
    scores: dict[str, float] = {k: 0.0 for k in FIELD_LABELS}
    top_topic_names: list[str] = []

    topics = inst_payload.get("topics") or []
    topic_shares = inst_payload.get("topic_share") or []
    x_concepts = inst_payload.get("x_concepts") or []

    total_count = sum(float(t.get("count") or 0) for t in topics) or 1.0

    for idx, t in enumerate(topics):
        t_name = clean_str(t.get("display_name"))
        sub_name = clean_str((t.get("subfield") or {}).get("display_name"))
        fld_name = clean_str((t.get("field") or {}).get("display_name"))
        dom_name = clean_str((t.get("domain") or {}).get("display_name"))
        weight = float(t.get("count") or 1.0) / total_count
        if idx < 5 and sub_name and sub_name not in top_topic_names:
            top_topic_names.append(sub_name)
        elif idx < 5 and t_name and t_name not in top_topic_names:
            top_topic_names.append(t_name)

        blob = f"{t_name} | {sub_name} | {fld_name}".lower()

        if fld_name in (
            "Computer Science",
            "Engineering",
            "Materials Science",
            "Chemical Engineering",
            "Energy",
            "Mathematics",
        ) or re.search(r"computer|software|artificial intelligence|engineering|cyber|informatics|robotics|information systems", blob):
            scores["it"] += weight * (1.35 if fld_name in ("Computer Science", "Engineering") else 0.85)

        if fld_name in (
            "Economics, Econometrics and Finance",
            "Business, Management and Accounting",
            "Decision Sciences",
        ) or re.search(r"finance|financial|economics|econometrics|accounting|business|management|marketing|banking|commerce", blob):
            scores["business"] += weight * 1.5

        if fld_name in (
            "Medicine",
            "Dentistry",
            "Nursing",
            "Pharmacology, Toxicology and Pharmaceutics",
            "Health Professions",
            "Immunology and Microbiology",
            "Neuroscience",
        ) or (dom_name == "Health Sciences"):
            scores["medicine"] += weight * 1.15

        if re.search(
            r"\blaw\b|legal|political science|international relations|public administration|sociology and political science|governance|diplomacy|criminology",
            blob,
        ):
            scores["law"] += weight * 1.65

        if fld_name in ("Arts and Humanities", "Psychology") or re.search(
            r"linguistics|language|literature|history|philosophy|education|architecture|design|visual arts|music|media|communication",
            blob,
        ):
            scores["humanities"] += weight * 1.4

    # Incorporate `topic_share` (identifies fields where the university specializes disproportionately)
    for ts in topic_shares[:15]:
        t_name = clean_str(ts.get("display_name"))
        sub_name = clean_str((ts.get("subfield") or {}).get("display_name"))
        fld_name = clean_str((ts.get("field") or {}).get("display_name"))
        val = float(ts.get("value") or 0.0) * 15.0
        blob = f"{t_name} | {sub_name} | {fld_name}".lower()

        if fld_name in ("Computer Science", "Engineering") or re.search(r"computer|software|engineering|informatics", blob):
            scores["it"] += val
        if fld_name in ("Economics, Econometrics and Finance", "Business, Management and Accounting") or re.search(
            r"finance|economics|business|accounting|management", blob
        ):
            scores["business"] += val * 1.3
        if fld_name in ("Medicine", "Dentistry", "Pharmacology, Toxicology and Pharmaceutics", "Health Professions"):
            scores["medicine"] += val
        if re.search(r"\blaw\b|legal|political science|international relations|public administration", blob):
            scores["law"] += val * 1.4
        if fld_name == "Arts and Humanities" or re.search(r"linguistics|language|education|architecture|design|arts|history|philosophy", blob):
            scores["humanities"] += val * 1.3

        if sub_name and len(top_topic_names) < 5 and sub_name not in top_topic_names:
            top_topic_names.append(sub_name)

    # Fallback `x_concepts` if present
    for c in x_concepts:
        cname = clean_str(c.get("display_name")).lower()
        cscore = float(c.get("score") or 0.0) / 100.0
        if cname in ("computer science", "engineering"):
            scores["it"] += cscore * 0.4
        elif cname in ("economics", "business", "finance"):
            scores["business"] += cscore * 0.5
        elif cname in ("medicine", "internal medicine", "pathology"):
            scores["medicine"] += cscore * 0.4
        elif cname in ("law", "political science"):
            scores["law"] += cscore * 0.5
        elif cname in ("art", "history", "philosophy", "linguistics", "psychology"):
            scores["humanities"] += cscore * 0.4

    # Strong boost if the university's own official name designates a specialized school
    for slug, rx in NAME_MAJOR_PATTERNS.items():
        if rx.search(uni_name):
            scores[slug] += 0.65

    ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)
    chosen_slugs = [slug for slug, sc in ranked if sc >= 0.07][:4]
    if not chosen_slugs and ranked and ranked[0][1] > 0:
        chosen_slugs = [ranked[0][0]]

    return chosen_slugs, top_topic_names[:4]


def fetch_openalex_json(url: str, retries: int = 3) -> dict | None:
    headers = {
        "User-Agent": "StudexAcademicNavigator/2.0 (https://github.com/evstifeevdaniil77-coder/studex)",
        "Accept": "application/json",
    }
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=25) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as exc:
            if attempt + 1 >= retries:
                print(f"  [OpenAlex warn] request failed after {retries} attempts: {exc}")
                return None
            time.sleep(0.8 * (attempt + 1))
    return None


def load_or_fetch_openalex_topics(target_records: list[dict]) -> dict[str, dict]:
    """
    Loads cached OpenAlex institution topic profiles from `openalex_topics_cache.json`.
    For any missing IDs among Top-1500 universities, fetches in batch pages from
    `https://api.openalex.org/institutions` and updates the local cache.
    """
    cache: dict[str, dict] = {}
    if OPENALEX_CACHE_PATH.exists():
        try:
            raw_cache = json.loads(OPENALEX_CACHE_PATH.read_text(encoding="utf-8"))
            if isinstance(raw_cache, dict):
                cache = raw_cache
        except Exception as exc:
            print(f"  [OpenAlex cache warn] could not parse existing cache: {exc}")

    target_ids = [short_openalex_id(r["openalex_id"]) for r in target_records if clean_str(r.get("openalex_id"))]
    missing_ids = [oid for oid in target_ids if oid not in cache]

    if not missing_ids:
        print(f"OpenAlex cache hit: {len(target_ids)}/{len(target_ids)} top universities loaded from {OPENALEX_CACHE_PATH.name}")
        return cache

    print(f"Enriching {len(missing_ids)} universities via OpenAlex batch API (cached: {len(target_ids) - len(missing_ids)})...")
    name_by_id = {short_openalex_id(r["openalex_id"]): r["name"] for r in target_records}

    # Step A: Bulk top-cited institutions pages (200 per request)
    if len(missing_ids) > 400:
        for page in range(1, 9):
            params = urllib.parse.urlencode(
                {
                    "filter": "type:education",
                    "sort": "cited_by_count:desc",
                    "per-page": 200,
                    "page": page,
                    "select": "id,display_name,topics,topic_share,x_concepts",
                }
            )
            url = f"https://api.openalex.org/institutions?{params}"
            payload = fetch_openalex_json(url)
            if not payload or not payload.get("results"):
                break
            for inst in payload["results"]:
                oid = short_openalex_id(inst.get("id", ""))
                if not oid:
                    continue
                uname = name_by_id.get(oid) or clean_str(inst.get("display_name"))
                slugs, top_topics = classify_openalex_topics(inst, uname)
                cache[oid] = {
                    "field_slugs": slugs,
                    "fields": [FIELD_LABELS[s] for s in slugs],
                    "top_topics": top_topics,
                }
            time.sleep(0.15)

    # Step B: Fetch exact remaining IDs from our Top-1500 in batches of 50
    still_missing = [oid for oid in target_ids if oid not in cache]
    batch_size = 50
    for start in range(0, len(still_missing), batch_size):
        batch = still_missing[start : start + batch_size]
        params = urllib.parse.urlencode(
            {
                "filter": "openalex:" + "|".join(batch),
                "per-page": 200,
                "select": "id,display_name,topics,topic_share,x_concepts",
            }
        )
        url = f"https://api.openalex.org/institutions?{params}"
        payload = fetch_openalex_json(url)
        found_in_batch: set[str] = set()
        if payload and payload.get("results"):
            for inst in payload["results"]:
                oid = short_openalex_id(inst.get("id", ""))
                if not oid:
                    continue
                found_in_batch.add(oid)
                uname = name_by_id.get(oid) or clean_str(inst.get("display_name"))
                slugs, top_topics = classify_openalex_topics(inst, uname)
                cache[oid] = {
                    "field_slugs": slugs,
                    "fields": [FIELD_LABELS[s] for s in slugs],
                    "top_topics": top_topics,
                }
        # Mark any unresolvable/merged IDs with name-inferred fallback so we don't re-query them
        for oid in batch:
            if oid not in found_in_batch and oid not in cache:
                uname = name_by_id.get(oid, "")
                slugs, top_topics = classify_openalex_topics({}, uname)
                cache[oid] = {
                    "field_slugs": slugs,
                    "fields": [FIELD_LABELS[s] for s in slugs],
                    "top_topics": top_topics,
                }
        time.sleep(0.15)

    OPENALEX_CACHE_PATH.write_text(
        json.dumps(cache, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"Saved OpenAlex topic cache ({len(cache)} institutions) -> {OPENALEX_CACHE_PATH}")
    return cache


def infer_fields_from_name(name: str) -> list[str]:
    slugs = [slug for slug, rx in NAME_MAJOR_PATTERNS.items() if rx.search(name)]
    return slugs


def run_world_module() -> list[dict]:
    world_path = resolve_dataset("world_universities_10000_en.xlsx")
    df = pd.read_excel(world_path, sheet_name="World_10k_EN")
    raw_total = len(df)

    # 1. Filter: keep only degree-granting Universities & Colleges
    df["_inst_type_clean"] = df["institution_type"].fillna("").astype(str).str.strip()
    df["_name_clean"] = df["name"].fillna("").astype(str).str.strip()

    is_edu = df["_inst_type_clean"].isin(["University", "College"])
    is_whitelisted = df["_name_clean"].str.contains(DEGREE_INSTITUTE_WHITELIST_RX, na=False)
    is_non_degree = df["_name_clean"].str.contains(NON_DEGREE_RX, na=False) & (~is_whitelisted)

    df = df[is_edu & (~is_non_degree)].copy().reset_index(drop=True)
    print(
        f"Filtered world dataset: {raw_total} -> {len(df)} degree-granting universities/colleges "
        f"(removed {raw_total - len(df)} non-degree orgs)"
    )

    df["research_works_count"] = pd.to_numeric(df["research_works_count"], errors="coerce").fillna(0).astype(int)
    df["cited_by_count"] = pd.to_numeric(df["cited_by_count"], errors="coerce").fillna(0).astype(int)

    # 2. log1p + StandardScaler + KMeans(k=3)
    X = np.log1p(df[["research_works_count", "cited_by_count"]].to_numpy(dtype=float))
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    kmeans = KMeans(n_clusters=3, random_state=42, n_init=10)
    df["_cluster_raw"] = kmeans.fit_predict(X_scaled)

    cluster_means = df.groupby("_cluster_raw")["cited_by_count"].mean().sort_values(ascending=False)
    tier_defs = [
        ("Tier 1", "Мировая научная элита"),
        ("Tier 2", "Сильный исследовательский вуз"),
        ("Tier 3", "Региональный / прикладной вуз"),
    ]
    tier_map = {int(cid): tier_defs[rank] for rank, cid in enumerate(cluster_means.index.tolist())}

    records: list[dict] = []
    for _, row in df.iterrows():
        works = int(row["research_works_count"])
        cited = int(row["cited_by_count"])
        tier, tier_label = tier_map[int(row["_cluster_raw"])]
        cpw = round(cited / max(works, 1), 1)
        records.append(
            {
                "openalex_id": clean_str(row["openalex_id"]),
                "name": clean_str(row["name"]),
                "institution_type": clean_str(row["institution_type"]),
                "country_code": clean_str(row["country_code"]),
                "country": clean_str(row["country"]),
                "city": clean_str(row["city"]),
                "official_url": clean_str(row["official_url"]),
                "research_works_count": works,
                "cited_by_count": cited,
                "citations_per_work": cpw,
                "ml_tier": tier,
                "ml_tier_label": tier_label,
            }
        )

    records.sort(key=lambda r: (r["cited_by_count"], r["research_works_count"]), reverse=True)

    # 3. Enrich Top-1500 universities with real OpenAlex academic directions
    top_slice = records[:TOP_ENRICH_COUNT]
    topics_cache = load_or_fetch_openalex_topics(top_slice)

    enriched_count = 0
    for idx, rec in enumerate(records):
        oid = short_openalex_id(rec["openalex_id"])
        cached = topics_cache.get(oid) if idx < TOP_ENRICH_COUNT else topics_cache.get(oid)
        if cached and cached.get("field_slugs"):
            rec["field_slugs"] = cached["field_slugs"]
            rec["fields"] = cached["fields"]
            if cached.get("top_topics"):
                rec["top_topics"] = cached["top_topics"]
            enriched_count += 1
        else:
            name_slugs = infer_fields_from_name(rec["name"])
            if name_slugs:
                rec["field_slugs"] = name_slugs
                rec["fields"] = [FIELD_LABELS[s] for s in name_slugs]

    print(f"Enriched {enriched_count} universities with OpenAlex topic faculties (Top-{TOP_ENRICH_COUNT} target)")
    return records


def run_contacts_module() -> list[dict]:
    mmt_path = resolve_dataset("dataset_mmt_2026.xlsx")
    df = pd.read_excel(mmt_path, sheet_name="Контакты_вузов")
    records: list[dict] = []
    for _, row in df.iterrows():
        name = clean_str(row.get("Название учреждения", ""))
        address = clean_str(row.get("Адрес", ""))
        phone = clean_str(row.get("Телефон", ""))
        region = clean_str(row.get("Регион", ""))
        inst_type = clean_str(row.get("Тип", ""))

        if name.endswith(" ш") and address.startswith("аҳри "):
            name = name[:-2].strip()
            address = "ш" + address
        elif name.endswith(" ш Вил") and address.startswith("аҳри "):
            name = name[:-6].strip()
            address = "ш" + address.split(" ояти ")[0].strip()

        if not name:
            continue
        records.append(
            {
                "type": inst_type,
                "region": region,
                "name": name,
                "address": address,
                "phone": phone,
            }
        )
    return records


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    print("Exporting University Contacts (Контакты_вузов)...")
    contacts_records = run_contacts_module()
    contacts_out = OUT_DIR / "uni_contacts.json"
    with contacts_out.open("w", encoding="utf-8") as f:
        json.dump(contacts_records, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Exported {len(contacts_records)} university contacts to {contacts_out}")

    print("\nRunning Module A: MMT Competition Index & Hybrid TF-IDF Recommender...")
    mmt_records = run_mmt_module(contacts_records)
    mmt_out = OUT_DIR / "mmt_ml.json"
    with mmt_out.open("w", encoding="utf-8") as f:
        json.dump(mmt_records, f, ensure_ascii=False, separators=(",", ":"))

    print("\nRunning Module B: K-Means Clustering + OpenAlex Topics Enrichment...")
    world_records = run_world_module()
    world_out = OUT_DIR / "world_ml.json"
    with world_out.open("w", encoding="utf-8") as f:
        json.dump(world_records, f, ensure_ascii=False, separators=(",", ":"))

    print("\n=== MMT ML Distribution (808 programs) ===")
    verdict_counts: dict[str, int] = {}
    for r in mmt_records:
        verdict_counts[r["ml_verdict"]] = verdict_counts.get(r["ml_verdict"], 0) + 1
    for k, v in sorted(verdict_counts.items(), key=lambda x: -x[1]):
        print(f"  {k}: {v}")

    sample = next((r for r in mmt_records if r["competition_index"] >= 0.65), mmt_records[0])
    print(
        f"\nSample Top-4 Recommendations for [{sample['combo_id']}] {sample['specialty']} "
        f"({sample['university']}) | comp={sample['competition_index']}:"
    )
    for idx, sim in enumerate(sample["similar_programs"], 1):
        tag = " [Меньше конкурс]" if sim["less_competitive"] else ""
        print(
            f"  {idx}. [{sim['similarity_pct']}%] {sim['specialty']} — {sim['university']} "
            f"({sim['city']}) | comp={sim['competition_index']} chance={sim['chance_score']}%{tag}"
        )

    print("\n=== World Universities K-Means Tiers ===")
    tier_counts: dict[str, int] = {}
    for r in world_records:
        key = f"{r['ml_tier']} ({r['ml_tier_label']})"
        tier_counts[key] = tier_counts.get(key, 0) + 1
    for k in sorted(tier_counts.keys()):
        print(f"  {k}: {tier_counts[k]}")

    print(f"\nExported:")
    print(f"  {mmt_out} ({mmt_out.stat().st_size / 1024:.1f} KB)")
    print(f"  {world_out} ({world_out.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
