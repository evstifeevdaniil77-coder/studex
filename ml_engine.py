#!/usr/bin/env python3
"""
Studex ML Engine
----------------
1. Module A: Content-Based Recommender (char_wb TF-IDF 3-4 grams + cosine similarity)
   and deterministic availability/competition scoring for 808 MMT Tajikistan programs.
2. Module B: K-Means (k=3) scientometric clustering (log1p + StandardScaler)
   for 10,000 global universities from OpenAlex.

Outputs:
  - public/data/mmt_ml.json
  - public/data/world_ml.json
"""

from __future__ import annotations

import json
import re
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parent
OUT_DIR = ROOT / "public" / "data"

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


def resolve_dataset(filename: str) -> Path:
    candidates = [ROOT / filename, ROOT / "data" / filename]
    for p in candidates:
        if p.exists():
            return p
    raise FileNotFoundError(f"Dataset not found: {filename} (checked: {', '.join(str(c) for c in candidates)})")


def clean_str(val) -> str:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return ""
    return str(val).strip()


def run_mmt_module() -> list[dict]:
    mmt_path = resolve_dataset("dataset_mmt_2026.xlsx")
    df = pd.read_excel(mmt_path, sheet_name="Специальности_2026")

    df["vacant_seats"] = pd.to_numeric(df["vacant_seats"], errors="coerce").fillna(0).astype(int)
    df["price_tjs"] = pd.to_numeric(df["price_tjs"], errors="coerce").fillna(0)
    df["specialty_clean"] = df["specialty"].apply(clean_str)
    df["tuition_type_clean"] = df["tuition_type"].apply(lambda v: clean_str(v).lower())

    # 1. TF-IDF по символьным n-граммам (корректно для таджикской и русской кириллицы)
    vectorizer = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 4), min_df=1)
    tfidf_matrix = vectorizer.fit_transform(df["specialty_clean"].tolist())
    sim_matrix = cosine_similarity(tfidf_matrix)

    # 2. Нормализация признаков для индекса доступности места (chance_score)
    seats = df["vacant_seats"].to_numpy(dtype=float)
    seats_min = float(seats.min())
    seats_max = float(seats.max())
    seats_span = max(seats_max - seats_min, 1.0)
    seats_norm = (seats - seats_min) / seats_span

    prices = df["price_tjs"].to_numpy(dtype=float)
    max_price_tjs = max(float(prices.max()), 1.0)
    tuition_types = df["tuition_type_clean"].tolist()

    chance_scores = []
    verdicts = []
    badge_types = []

    for i in range(len(df)):
        t_type = tuition_types[i]
        v_seats = int(seats[i])
        price_val = 0.0 if t_type == "budget" else float(prices[i])
        price_norm = 1.0 if t_type == "budget" else (1.0 - (price_val / max_price_tjs))

        raw_score = 0.65 * float(seats_norm[i]) + 0.35 * float(price_norm)
        if t_type == "budget" and v_seats <= 3:
            raw_score *= 0.55

        score = round(float(np.clip(raw_score * 100.0, 8.0, 96.0)), 1)
        chance_scores.append(score)

        if t_type == "budget" and v_seats <= 3:
            verdicts.append("Высокий конкурс")
            badge_types.append("high_comp")
        elif score >= 58.0:
            verdicts.append("Высокий шанс")
            badge_types.append("high_chance")
        else:
            verdicts.append("Средний конкурс")
            badge_types.append("medium_comp")

    # 3. Формирование обогащённых записей + ТОП-3 похожие программы (similar_programs)
    base_records = []
    for i, row in df.iterrows():
        price_num = float(row["price_tjs"])
        price_clean = int(price_num) if price_num.is_integer() else round(price_num, 2)
        base_records.append({
            "combo_id": int(row["combo_id"]),
            "level": clean_str(row["level"]),
            "cluster": int(row["cluster"]),
            "code": clean_str(row["code"]),
            "specialty": clean_str(row["specialty"]),
            "university": clean_str(row["university"]),
            "city": clean_str(row["city"]),
            "study_form": clean_str(row["study_form"]),
            "tuition_type": clean_str(row["tuition_type"]).lower(),
            "price_tjs": price_clean,
            "language": clean_str(row["language"]),
            "vacant_seats": int(row["vacant_seats"]),
            "chance_score": chance_scores[i],
            "ml_verdict": verdicts[i],
            "ml_badge_type": badge_types[i],
        })

    for i in range(len(base_records)):
        sims = sim_matrix[i].copy()
        sims[i] = -1.0  # исключаем саму программу
        top_idx = np.argsort(sims)[::-1][:3]
        similar = []
        for idx in top_idx:
            other = base_records[int(idx)]
            similar.append({
                "combo_id": other["combo_id"],
                "specialty": other["specialty"],
                "university": other["university"],
                "city": other["city"],
                "tuition_type": other["tuition_type"],
                "price_tjs": other["price_tjs"],
                "vacant_seats": other["vacant_seats"],
                "chance_score": other["chance_score"],
                "similarity_pct": int(round(float(sims[int(idx)]) * 100)),
            })
        base_records[i]["similar_programs"] = similar

    return base_records


def run_world_module() -> list[dict]:
    world_path = resolve_dataset("world_universities_10000_en.xlsx")
    df = pd.read_excel(world_path, sheet_name="World_10k_EN")
    raw_total = len(df)

    # 1. Фильтрация: оставляем только University / College и отсеиваем НИИ, клиники, лаборатории, министерства
    df["_inst_type_clean"] = df["institution_type"].fillna("").astype(str).str.strip()
    df["_name_clean"] = df["name"].fillna("").astype(str).str.strip()

    is_edu = df["_inst_type_clean"].isin(["University", "College"])
    is_whitelisted = df["_name_clean"].str.contains(DEGREE_INSTITUTE_WHITELIST_RX, na=False)
    is_non_degree = df["_name_clean"].str.contains(NON_DEGREE_RX, na=False) & (~is_whitelisted)

    df = df[is_edu & (~is_non_degree)].copy().reset_index(drop=True)
    print(f"Filtered world dataset: {raw_total} -> {len(df)} degree-granting universities/colleges (removed {raw_total - len(df)} non-degree orgs)")

    df["research_works_count"] = pd.to_numeric(df["research_works_count"], errors="coerce").fillna(0).astype(int)
    df["cited_by_count"] = pd.to_numeric(df["cited_by_count"], errors="coerce").fillna(0).astype(int)

    # Логарифмирование степенного распределения + StandardScaler + KMeans(k=3)
    X = np.log1p(df[["research_works_count", "cited_by_count"]].to_numpy(dtype=float))
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    kmeans = KMeans(n_clusters=3, random_state=42, n_init=10)
    raw_labels = kmeans.fit_predict(X_scaled)
    df["_cluster_raw"] = raw_labels

    # Сортируем кластеры по убыванию среднего cited_by_count
    cluster_means = df.groupby("_cluster_raw")["cited_by_count"].mean().sort_values(ascending=False)
    tier_map = {}
    tier_defs = [
        ("Tier 1", "Мировая научная элита"),
        ("Tier 2", "Сильный исследовательский вуз"),
        ("Tier 3", "Региональный / прикладной вуз"),
    ]
    for rank, cluster_id in enumerate(cluster_means.index.tolist()):
        tier_map[int(cluster_id)] = tier_defs[rank]

    records = []
    for _, row in df.iterrows():
        works = int(row["research_works_count"])
        cited = int(row["cited_by_count"])
        tier, tier_label = tier_map[int(row["_cluster_raw"])]
        cpw = round(cited / max(works, 1), 1)
        records.append({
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
        })

    # Сортируем по убыванию цитирований, чтобы топовые вузы шли первыми
    records.sort(key=lambda r: (r["cited_by_count"], r["research_works_count"]), reverse=True)
    return records


def run_contacts_module() -> list[dict]:
    mmt_path = resolve_dataset("dataset_mmt_2026.xlsx")
    df = pd.read_excel(mmt_path, sheet_name="Контакты_вузов")
    records = []
    for _, row in df.iterrows():
        name = clean_str(row.get("Название учреждения", ""))
        address = clean_str(row.get("Адрес", ""))
        phone = clean_str(row.get("Телефон", ""))
        region = clean_str(row.get("Регион", ""))
        inst_type = clean_str(row.get("Тип", ""))

        # Исправляем артефакт переноса «ш | аҳри ...» из PDF/Excel
        if name.endswith(" ш") and address.startswith("аҳри "):
            name = name[:-2].strip()
            address = "ш" + address
        elif name.endswith(" ш Вил") and address.startswith("аҳри "):
            name = name[:-6].strip()
            address = "ш" + address.split(" ояти ")[0].strip()

        if not name:
            continue
        records.append({
            "type": inst_type,
            "region": region,
            "name": name,
            "address": address,
            "phone": phone,
        })
    return records


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    print("Running Module A: MMT Content-Based Recommender & Chance Scoring...")
    mmt_records = run_mmt_module()
    mmt_out = OUT_DIR / "mmt_ml.json"
    with mmt_out.open("w", encoding="utf-8") as f:
        json.dump(mmt_records, f, ensure_ascii=False, separators=(",", ":"))

    print("Running Module B: K-Means Clustering for 10,000 World Universities...")
    world_records = run_world_module()
    world_out = OUT_DIR / "world_ml.json"
    with world_out.open("w", encoding="utf-8") as f:
        json.dump(world_records, f, ensure_ascii=False, separators=(",", ":"))

    print("Exporting University Contacts (Контакты_вузов)...")
    contacts_records = run_contacts_module()
    contacts_out = OUT_DIR / "uni_contacts.json"
    with contacts_out.open("w", encoding="utf-8") as f:
        json.dump(contacts_records, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Exported {len(contacts_records)} university contacts to {contacts_out}")

    # Статистика в консоль
    print("\n=== MMT ML Distribution (808 programs) ===")
    verdict_counts: dict[str, int] = {}
    for r in mmt_records:
        verdict_counts[r["ml_verdict"]] = verdict_counts.get(r["ml_verdict"], 0) + 1
    for k, v in sorted(verdict_counts.items(), key=lambda x: -x[1]):
        print(f"  {k}: {v}")

    first = mmt_records[0]
    print(f"\nSample Top-3 TF-IDF Recommendations for [{first['combo_id']}] {first['specialty']} ({first['university']}):")
    for idx, sim in enumerate(first["similar_programs"], 1):
        print(f"  {idx}. [{sim['similarity_pct']}%] {sim['specialty']} — {sim['university']} ({sim['city']}) | chance={sim['chance_score']}%")

    print("\n=== World Universities K-Means Tiers (10,000 institutions) ===")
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
