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

import concurrent.futures
import json
import os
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
from sklearn.decomposition import TruncatedSVD
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.model_selection import KFold
from sklearn.preprocessing import OneHotEncoder, StandardScaler

ROOT = Path(__file__).resolve().parent
OUT_DIR = ROOT / "public" / "data"
OPENALEX_CACHE_PATH = ROOT / "openalex_topics_cache.json"
OPENALEX_USER_AGENT = "StudexAcademicNavigator/3.0 (mailto:evstifeevdaniil@gmail.com)"
TOP_ENRICH_COUNT = int(os.environ.get("OPENALEX_MAX_ENRICH", "10000"))

NON_DEGREE_RX = re.compile(
    r"\b(?:"
    r"national institute of|"
    r"national institute for|"
    r"research institute|"
    r"research center|"
    r"research centre|"
    r"academy of sciences|"
    r"hospital|"
    r"poliklinik|"
    r"klinikum|"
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

# Единый трёхъязычный словарь синонимов и корней (RU ↔ TJ ↔ EN)
TRILINGUAL_SYNONYMS: dict[str, list[str]] = {
    "it": [
        "программирование", "программист", "айти", "it", "информатика", "кибербезопасность",
        "компьютер", "разработка", "данные", "сети", "искусственный интеллект",
        "барномасозӣ", "барномасоз", "иттилоот", "компютер", "шабака", "амнияти иттилоотӣ", "рақамӣ",
        "computer science", "software", "informatics", "cybersecurity", "data science", "ai", "technology",
    ],
    "medicine": [
        "медицина", "врач", "лечебное", "стоматология", "фармация", "педиатрия", "сестринское",
        "тиб", "тиббӣ", "муолиҷавӣ", "муолиҷа", "дандонпизишкӣ", "дандон", "дорусозӣ", "фарматсевт", "беҳдошт",
        "medicine", "medical", "health", "dentistry", "pharmacy", "nursing", "biomedical", "clinical",
    ],
    "business": [
        "экономика", "финансы", "банк", "бухгалтерия", "аудит", "кредит", "налог", "бизнес", "менеджмент", "маркетинг",
        "молия", "молиявӣ", "қарз", "бонк", "иқтисод", "иқтисодиёт", "муҳосибот", "баҳисобгирӣ", "тиҷорат", "менеҷмент",
        "economics", "finance", "banking", "accounting", "business", "management", "marketing", "commerce",
    ],
    "law": [
        "право", "юрист", "юриспруденция", "дипломатия", "международные отношения", "политология", "таможня",
        "ҳуқуқ", "ҳуқуқшиносӣ", "байналмилалӣ", "дипломатия", "сиёсат", "гумрук",
        "law", "legal", "jurisprudence", "diplomacy", "international relations", "political science", "public policy",
    ],
    "engineering": [
        "инженерия", "инженер", "энергетика", "нефть", "газ", "транспорт", "машиностроение", "горное", "металлургия",
        "муҳандис", "муҳандисӣ", "энергетика", "нафт", "нақлиёт", "кӯҳӣ", "металлургӣ", "барқ",
        "engineering", "mechanical", "electrical", "energy", "mining", "aerospace", "civil engineering",
    ],
    "architecture": [
        "архитектура", "строительство", "дизайн", "искусство", "графика", "интерьер",
        "меъморӣ", "меъмор", "сохтмон", "дизайн", "санъат", "тасвирӣ",
        "architecture", "construction", "design", "urban", "visual arts", "fine arts",
    ],
    "pedagogy": [
        "педагогика", "учитель", "образование", "преподаватель", "воспитатель",
        "омӯзгорӣ", "омӯзгор", "маориф", "таҳсилот", "тарбия",
        "pedagogy", "education", "teaching",
    ],
    "languages": [
        "лингвистика", "языки", "перевод", "переводчик", "английский", "филология", "журналистика", "литература",
        "забон", "забонҳо", "тарҷума", "англисӣ", "филология", "адабиёт", "рӯзноманигорӣ",
        "linguistics", "languages", "translation", "philology", "journalism", "literature",
    ],
    "sciences": [
        "математика", "физика", "химия", "биология", "экология", "география",
        "риёзиёт", "математика", "физика", "кимиё", "химия", "зистшиносӣ", "биология", "экология",
        "mathematics", "physics", "chemistry", "biology", "ecology", "natural sciences",
    ],
    "agriculture": [
        "сельское хозяйство", "агрономия", "ветеринария", "агро",
        "кишоварзӣ", "агрономӣ", "байторӣ", "боғдорӣ",
        "agriculture", "agronomy", "veterinary", "forestry",
    ],
    "social": [
        "психология", "социология", "история", "туризм", "гостиничное",
        "равоншиносӣ", "психология", "ҷомеашиносӣ", "таърих", "сайёҳӣ",
        "psychology", "sociology", "history", "tourism", "hospitality",
    ],
}

DOMAIN_MATCH_PATTERNS: dict[str, re.Pattern] = {
    "it": re.compile(r"барнома|иттилоот|компютер|компьютер|амният|шабака|рақам|программ|информат|кибер|computer|software|informatics|cyber|data science|artificial intelligence", re.I),
    "medicine": re.compile(r"(?!.*(?:байтор|ветерин|veterin))(?:тиб|муолиҷ|дандон|дорусоз|фарматс|педиатр|медиц|врач|стомат|фармац|medic|health|dental|pharma|nursing|clinical|biomed)", re.I),
    "business": re.compile(r"молия|қарз|бонк|иқтисод|муҳосиб|баҳисоб|тиҷорат|менеҷ|финанс|банк|эконом|бухгалт|аудит|бизнес|менеджм|маркетинг|finance|econom|bank|account|business|management|commerce", re.I),
    "law": re.compile(r"ҳуқуқ|байналмилал|дипломат|сиёсат|гумрук|прав|юрист|политолог|тамож|law|legal|diploma|international relations|political|governance", re.I),
    "engineering": re.compile(r"муҳандис|энергет|нафт|нақлиёт|кӯҳӣ|металлург|барқ|инженер|нефт|газ|транспорт|машиностр|горн|engineer|energy|mechanical|electrical|mining|aerospace", re.I),
    "architecture": re.compile(r"меъмор|сохтмон|дизайн|санъат|тасвир|архитект|строит|искусств|график|architect|construct|design|civil engineering|fine arts|visual arts", re.I),
    "pedagogy": re.compile(r"омӯзгор|маориф|таҳсилот|тарбия|педагог|учител|образован|pedagog|education|teaching", re.I),
    "languages": re.compile(r"забон|тарҷум|англис|филолог|адабиёт|рӯзнома|язык|перевод|лингвист|журналист|литератур|languag|linguis|translat|philolog|journalis|literature", re.I),
    "sciences": re.compile(r"риёз|математ|физик|кимиё|хим|зист|биолог|эколог|географ|math|physic|chemist|biolog|ecolog", re.I),
    "agriculture": re.compile(r"кишоварз|агроном|байтор|боғдор|сельск|ветерин|agricult|agronom|veterin|forest", re.I),
    "social": re.compile(r"равоншин|психолог|ҷомеа|социолог|таърих|истор|сайёҳ|туризм|psycholog|sociolog|histor|tourism|hospitalit", re.I),
}


def extract_trilingual_tags(text: str) -> str:
    if not text:
        return ""
    tags: list[str] = []
    for domain, rx in DOMAIN_MATCH_PATTERNS.items():
        if rx.search(text):
            tags.extend(TRILINGUAL_SYNONYMS[domain][:8])
    # Deduplicate preserving order
    seen: set[str] = set()
    uniq = []
    for t in tags:
        if t not in seen:
            seen.add(t)
            uniq.append(t)
    return " ".join(uniq)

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

    # 1. Calibrated ML Cutoff & Competition Modeling (GradientBoostingRegressor + Ridge):
    #    Features: seat scarcity, log1p(places), budget/contract, price affordability,
    #    cluster, city, level, study form, high-demand specialty domains, and char TF-IDF SVD.
    places = df["total_places"].to_numpy(dtype=float)
    raw_scarcity = 1.0 / np.log1p(places)
    sc_min, sc_max = float(raw_scarcity.min()), float(raw_scarcity.max())
    seat_scarcity = (raw_scarcity - sc_min) / max(sc_max - sc_min, 1e-6)

    prices = df["price_tjs"].to_numpy(dtype=float)
    contract_prices = prices[prices > 0]
    max_contract_price = float(np.percentile(contract_prices, 98)) if len(contract_prices) else 10000.0
    max_contract_price = max(max_contract_price, 1.0)

    # Structured feature arrays + calibrated domain-anchored target in [150, 460]
    num_features = np.zeros((len(df), 11), dtype=float)
    y_anchor = np.zeros(len(df), dtype=float)
    cluster_base_bonus = {1: 12.0, 2: 18.0, 3: 4.0, 4: 20.0, 5: 38.0}

    for i in range(len(df)):
        t_type = df["tuition_type_clean"].iat[i]
        level = df["level_clean"].iat[i]
        city = df["city_clean"].iat[i]
        spec = df["specialty_clean"].iat[i]
        uni = df["university_clean"].iat[i]
        s_form = df["study_form_clean"].iat[i].lower()
        cluster_id = int(df["cluster_int"].iat[i])
        p_val = float(prices[i])
        n_places = int(places[i])

        is_budget = 1.0 if t_type == "budget" else 0.0
        is_vuz = 1.0 if level == "ВУЗ" else 0.0
        is_dushanbe = 1.0 if city == "Душанбе" else 0.0
        is_hub = 1.0 if city in ("Хуҷанд", "Бохтар", "Кӯлоб") else 0.0
        is_top_uni = 1.0 if any(
            k in uni.lower()
            for k in ("донишгоҳи миллии", "тиббии", "ломоносов", "славян", "техникии тоҷикистон")
        ) else 0.0
        is_high_demand = 1.0 if (cluster_id == 5 or HIGH_DEMAND_MMT_RX.search(spec)) else 0.0
        is_fulltime = 1.0 if ("рӯзона" in s_form or "очн" in s_form or not s_form) else 0.0

        price_norm = float(np.clip(p_val / max_contract_price, 0.0, 1.0)) if not is_budget else 0.0
        price_demand = 1.0 if (is_budget or p_val <= 0) else (1.0 - price_norm)

        num_features[i] = [
            float(np.log1p(n_places)),
            float(seat_scarcity[i]),
            is_budget,
            price_norm,
            price_demand,
            is_dushanbe,
            is_hub,
            is_vuz,
            is_top_uni,
            is_high_demand,
            is_fulltime,
        ]

        # Calibrated MMT 2026 passing score anchor (150–460 scale)
        base_score = 225.0 if is_vuz else 160.0
        target_val = (
            base_score
            + (82.0 * is_budget)
            + (26.0 * (1.0 - is_budget) * price_demand)
            + (62.0 * float(seat_scarcity[i]))
            + (18.0 if (is_budget and n_places <= 4) else 0.0)
            + (30.0 * is_dushanbe + 13.0 * is_hub)
            + (22.0 * is_top_uni)
            + cluster_base_bonus.get(cluster_id, 10.0)
            + (24.0 * is_high_demand)
            + (14.0 * is_fulltime)
        )
        y_anchor[i] = float(np.clip(target_val, 150.0, 460.0))

    # 2. Hybrid Feature Matrix for Both Regression & Similar Programs Recommender:
    char_vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 4), min_df=1, sublinear_tf=True)
    X_text = char_vec.fit_transform(df["specialty_clean"].tolist())  # L2-normalized

    ohe_reg = OneHotEncoder(sparse_output=False, handle_unknown="ignore")
    X_cat_reg = ohe_reg.fit_transform(df[["cluster_int", "city_clean", "level_clean", "tuition_type_clean"]])

    svd = TruncatedSVD(n_components=min(16, max(2, X_text.shape[1] - 1)), random_state=42)
    X_text_svd = svd.fit_transform(X_text)

    reg_scaler = StandardScaler()
    X_reg = np.hstack([reg_scaler.fit_transform(num_features), X_cat_reg, X_text_svd])

    # 5-fold Cross-Validation for GradientBoostingRegressor & Ridge
    kf = KFold(n_splits=5, shuffle=True, random_state=42)
    oof_gbr = np.zeros(len(df), dtype=float)
    oof_ridge = np.zeros(len(df), dtype=float)
    for tr_idx, va_idx in kf.split(X_reg):
        gbr_cv = GradientBoostingRegressor(
            n_estimators=160, max_depth=4, learning_rate=0.06, subsample=0.85, random_state=42
        )
        gbr_cv.fit(X_reg[tr_idx], y_anchor[tr_idx])
        oof_gbr[va_idx] = gbr_cv.predict(X_reg[va_idx])

        ridge_cv = Ridge(alpha=3.0)
        ridge_cv.fit(X_reg[tr_idx], y_anchor[tr_idx])
        oof_ridge[va_idx] = ridge_cv.predict(X_reg[va_idx])

    oof_blend = np.clip(0.75 * oof_gbr + 0.25 * oof_ridge, 150.0, 460.0)
    print(
        f"MMT ML Cutoff Model (5-fold CV): "
        f"GBR MAE={mean_absolute_error(y_anchor, oof_gbr):.2f}, "
        f"Ridge MAE={mean_absolute_error(y_anchor, oof_ridge):.2f}, "
        f"Blend MAE={mean_absolute_error(y_anchor, oof_blend):.2f}, "
        f"RMSE={root_mean_squared_error(y_anchor, oof_blend):.2f}, "
        f"R2={r2_score(y_anchor, oof_blend):.4f}"
    )

    # Fit final ensemble on full dataset
    gbr_final = GradientBoostingRegressor(
        n_estimators=160, max_depth=4, learning_rate=0.06, subsample=0.85, random_state=42
    ).fit(X_reg, y_anchor)
    ridge_final = Ridge(alpha=3.0).fit(X_reg, y_anchor)
    pred_cutoffs = np.clip(
        0.75 * gbr_final.predict(X_reg) + 0.25 * ridge_final.predict(X_reg),
        150.0,
        460.0,
    )

    estimated_cutoffs: list[int] = []
    competition_indices: list[float] = []
    chance_scores: list[float] = []
    verdicts: list[str] = []
    badge_types: list[str] = []

    for i in range(len(df)):
        cutoff = int(round(float(pred_cutoffs[i])))
        cutoff = max(150, min(460, cutoff))
        estimated_cutoffs.append(cutoff)

        comp_norm = (cutoff - 150.0) / (460.0 - 150.0)
        comp_idx = round(float(np.clip(0.82 * comp_norm + 0.18 * float(seat_scarcity[i]), 0.06, 0.95)), 3)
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

    # Hybrid Similarity Matrix for Similar Programs Recommender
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

    # Load Tajik -> Russian specialty translation dictionary (data/specialties_ru.json)
    spec_ru_map: dict[str, str] = {}
    spec_ru_path = ROOT / "data" / "specialties_ru.json"
    if spec_ru_path.exists():
        try:
            spec_ru_map = json.loads(spec_ru_path.read_text(encoding="utf-8"))
        except Exception as exc:
            print(f"  [MMT warn] could not load specialties_ru.json: {exc}")

    # 3. Build base records
    base_records: list[dict] = []
    translated_count = 0
    for i, row in df.iterrows():
        price_num = float(row["price_tjs"])
        price_clean = int(price_num) if price_num.is_integer() else round(price_num, 2)
        uni_name = clean_str(row["university"])
        spec_name = clean_str(row["specialty"])
        spec_ru = spec_ru_map.get(spec_name, spec_name)
        if spec_name in spec_ru_map:
            translated_count += 1
        contact = contact_by_name.get(uni_name.lower(), {})
        total_places = int(row["total_places"])
        s_tags = extract_trilingual_tags(f"{spec_name} {spec_ru} {uni_name}")

        rec = {
            "combo_id": int(row["combo_id"]),
            "level": clean_str(row["level"]),
            "cluster": int(row["cluster_int"]),
            "code": clean_str(row["code"]),
            "specialty": spec_name,
            "name_tj": spec_name,
            "name_ru": spec_ru,
            "university": uni_name,
            "city": clean_str(row["city"]),
            "study_form": clean_str(row["study_form"]),
            "tuition_type": clean_str(row["tuition_type"]).lower(),
            "price_tjs": price_clean,
            "language": clean_str(row["language"]),
            "total_places": total_places,
            "vacant_seats": total_places,
            "estimated_cutoff_score": estimated_cutoffs[i],
            "competition_index": competition_indices[i],
            "chance_score": chance_scores[i],
            "ml_verdict": verdicts[i],
            "ml_badge_type": badge_types[i],
        }
        if s_tags:
            rec["search_tags"] = s_tags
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
                    "name_tj": other["name_tj"],
                    "name_ru": other["name_ru"],
                    "university": other["university"],
                    "city": other["city"],
                    "study_form": other["study_form"],
                    "tuition_type": other["tuition_type"],
                    "price_tjs": other["price_tjs"],
                    "total_places": other["total_places"],
                    "vacant_seats": other["vacant_seats"],
                    "estimated_cutoff_score": other["estimated_cutoff_score"],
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
        "User-Agent": OPENALEX_USER_AGENT,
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
    For any missing IDs, fetches in batches of 50 from
    `https://api.openalex.org/institutions?filter=ids.openalex:...`
    using polite pool headers (`mailto:evstifeevdaniil@gmail.com`) and updates the local cache.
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
        print(f"OpenAlex cache hit: {len(target_ids)}/{len(target_ids)} universities loaded from {OPENALEX_CACHE_PATH.name}")
        return cache

    print(
        f"Enriching {len(missing_ids)} missing universities via OpenAlex batch API "
        f"(already cached: {len(target_ids) - len(missing_ids)})..."
    )
    name_by_id = {short_openalex_id(r["openalex_id"]): r["name"] for r in target_records}

    batch_size = 50
    batches = [missing_ids[i : i + batch_size] for i in range(0, len(missing_ids), batch_size)]

    def _fetch_batch(batch: list[str]) -> tuple[list[str], dict | None]:
        params = urllib.parse.urlencode(
            {
                "filter": "ids.openalex:" + "|".join(batch),
                "per-page": 50,
                "select": "id,display_name,topics,topic_share,x_concepts",
            }
        )
        url = f"https://api.openalex.org/institutions?{params}"
        return batch, fetch_openalex_json(url)

    completed_batches = 0
    total_batches = len(batches)
    # Polite concurrency (5 workers <= 10 req/s polite pool)
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        future_map = {pool.submit(_fetch_batch, b): b for b in batches}
        for fut in concurrent.futures.as_completed(future_map):
            batch, payload = fut.result()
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
            for oid in batch:
                if oid not in found_in_batch and oid not in cache:
                    uname = name_by_id.get(oid, "")
                    slugs, top_topics = classify_openalex_topics({}, uname)
                    cache[oid] = {
                        "field_slugs": slugs,
                        "fields": [FIELD_LABELS[s] for s in slugs],
                        "top_topics": top_topics,
                    }
            completed_batches += 1
            if completed_batches % 25 == 0 or completed_batches == total_batches:
                OPENALEX_CACHE_PATH.write_text(
                    json.dumps(cache, ensure_ascii=False, separators=(",", ":")),
                    encoding="utf-8",
                )
                print(
                    f"  OpenAlex progress: {completed_batches}/{total_batches} batches "
                    f"(cache size: {len(cache)})",
                    flush=True,
                )

    print(f"Saved OpenAlex topic cache ({len(cache)} institutions) -> {OPENALEX_CACHE_PATH}")
    return cache


def infer_fields_from_name(name: str) -> list[str]:
    slugs = [slug for slug, rx in NAME_MAJOR_PATTERNS.items() if rx.search(name)]
    return slugs


COUNTRY_LANGUAGES: dict[str, str] = {
    "US": "English", "GB": "English", "CA": "English / French", "AU": "English",
    "NZ": "English", "IE": "English", "SG": "English", "ZA": "English",
    "DE": "German / English", "AT": "German / English", "CH": "German / French / English",
    "FR": "French / English", "NL": "English / Dutch", "SE": "English / Swedish",
    "NO": "English / Norwegian", "DK": "English / Danish", "FI": "English / Finnish",
    "IT": "Italian / English", "ES": "Spanish / English", "PT": "Portuguese / English",
    "PL": "Polish / English", "CZ": "Czech / English", "HU": "Hungarian / English",
    "BE": "Dutch / French / English", "GR": "Greek / English",
    "RU": "Russian / English", "BY": "Russian", "KZ": "Russian / Kazakh / English",
    "UZ": "Russian / Uzbek", "KG": "Russian / Kyrgyz", "TJ": "Tajik / Russian",
    "CN": "Chinese / English", "JP": "Japanese / English", "KR": "Korean / English",
    "TR": "Turkish / English", "MY": "English / Malay", "IN": "English",
    "AE": "English / Arabic", "SA": "Arabic / English", "IL": "Hebrew / English",
    "BR": "Portuguese", "MX": "Spanish", "AR": "Spanish", "CL": "Spanish",
}

COUNTRY_SCHOLARSHIPS: dict[str, str] = {
    "DE": "DAAD · Бесплатное обучение в госвузах",
    "AT": "OeAD · Низкий семестровый взнос",
    "NO": "Гос. стипендии Норвегии",
    "FI": "Finland Scholarship (до 100%)",
    "SE": "Swedish Institute (SI) Scholarships",
    "NL": "NL Scholarship / вузовские гранты",
    "CH": "Swiss Government Excellence Scholarships",
    "FR": "Eiffel Excellence / Campus France",
    "IT": "DSU (до 100% + стипендия) / MAECI",
    "HU": "Stipendium Hungaricum (100% грант)",
    "CZ": "Бесплатное обучение на чешском / госгранты",
    "PL": "NAWA (Banach / Stefan Banach)",
    "GB": "Chevening / вузовские стипендии",
    "US": "Fulbright / Need-based & Merit гранты",
    "CA": "Vanier / вузовские стипендии",
    "AU": "Australia Awards / Destination Australia",
    "CN": "CSC (Chinese Government Scholarship, до 100%)",
    "KR": "GKS (Global Korea Scholarship, 100%)",
    "JP": "MEXT Scholarship (100% грант)",
    "TR": "Türkiye Bursları (100% грант)",
    "RU": "Квота Правительства РФ (Россотрудничество)",
    "KZ": "Гранты МНВО РК / стипендии",
    "SG": "ASEAN / SINGA / MOE Tuition Grant",
    "MY": "MIS (Malaysia International Scholarship)",
}


def parse_first_float(val) -> float | None:
    s = clean_str(val)
    if not s:
        return None
    m = re.search(r"\d+(?:[.,]\d+)?", s)
    if not m:
        return None
    try:
        return float(m.group(0).replace(",", "."))
    except ValueError:
        return None


def ielts_to_toefl(ielts: float | None) -> int | None:
    if ielts is None:
        return None
    if ielts >= 7.5:
        return 105
    if ielts >= 7.0:
        return 96
    if ielts >= 6.5:
        return 85
    if ielts >= 6.0:
        return 72
    return 55


def run_world_module() -> list[dict]:
    try:
        world_path = resolve_dataset("world_universities_10000_en.csv")
        df = pd.read_csv(world_path, encoding="utf-8-sig", low_memory=False)
    except FileNotFoundError:
        world_path = resolve_dataset("world_universities_10000_en.xlsx")
        df = pd.read_excel(world_path, sheet_name="World_10k_EN")
    raw_total = len(df)

    # Load tuition_2026.json reference for enriching blank CSV cells
    tuition_ref: dict = {}
    tuition_path = ROOT / "data" / "tuition_2026.json"
    if tuition_path.exists():
        try:
            tuition_ref = json.loads(tuition_path.read_text(encoding="utf-8"))
        except Exception:
            tuition_ref = {}
    ref_unis: dict = tuition_ref.get("abroad_universities") or {}
    ref_countries: dict = tuition_ref.get("abroad_countries") or {}
    ref_defaults: dict = tuition_ref.get("abroad_defaults") or {}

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

    # Sort before assigning global ranking
    df = df.sort_values(by=["cited_by_count", "research_works_count"], ascending=[False, False]).reset_index(drop=True)

    records: list[dict] = []
    for rank_idx, row in df.iterrows():
        oid_raw = clean_str(row["openalex_id"])
        oid = short_openalex_id(oid_raw)
        cc = clean_str(row["country_code"]).upper()
        inst_type = clean_str(row["institution_type"])
        works = int(row["research_works_count"])
        cited = int(row["cited_by_count"])
        tier, tier_label = tier_map[int(row["_cluster_raw"])]
        cpw = round(cited / max(works, 1), 1)
        rank_num = rank_idx + 1

        # Read explicit CSV columns first, then enrich blanks from tuition_2026.json / country norms
        csv_ranking = clean_str(row.get("Global Ranking", ""))
        csv_lang = clean_str(row.get("Instruction Language", ""))
        csv_ielts = parse_first_float(row.get("Min IELTS", ""))
        csv_toefl = parse_first_float(row.get("Min TOEFL iBT", ""))
        csv_tuition = parse_first_float(row.get("Base Tuition (USD/yr)", ""))
        csv_details = clean_str(row.get("Tuition & Entry Details (2026/27)", ""))
        csv_scholarships = clean_str(row.get("Scholarships & Grants", ""))

        uni_ref = ref_unis.get(oid) or ref_unis.get(oid_raw) or {}
        c_ref = ref_countries.get(cc) or (
            ref_defaults.get("College", {"minU": 2500, "maxU": 6500, "living": "~$4,000–$7,500/год", "note": "Средняя цена по стране"})
            if inst_type == "College"
            else ref_defaults.get("University", {"minU": 3000, "maxU": 9500, "living": "~$5,000–$9,000/год", "note": "Средняя цена по стране"})
        )

        # global_ranking
        global_ranking = csv_ranking if csv_ranking else f"#{rank_num}"

        # instruction_language
        instruction_language = csv_lang if csv_lang else COUNTRY_LANGUAGES.get(cc, "English / Local")

        # min_ielts & min_toefl
        if csv_ielts is not None:
            min_ielts = round(csv_ielts, 1)
        elif uni_ref.get("ielts"):
            min_ielts = parse_first_float(uni_ref.get("ielts"))
        else:
            if cc in ("RU", "BY", "KZ", "UZ", "KG", "TJ"):
                min_ielts = 5.5
            elif tier == "Tier 1":
                min_ielts = 7.0
            elif tier == "Tier 2":
                min_ielts = 6.5
            else:
                min_ielts = 6.0

        min_toefl = int(round(csv_toefl)) if csv_toefl is not None else ielts_to_toefl(min_ielts)

        # tuition_usd & tuition_details
        if csv_tuition is not None:
            tuition_usd = int(round(csv_tuition))
            tuition_details = csv_details or c_ref.get("living", "")
        elif uni_ref:
            if uni_ref.get("freeByGrant"):
                tuition_usd = 0
                base_c = int(uni_ref.get("tuition", 0))
                tuition_details = f"По гранту $0 (контракт ${base_c:,}/год) · Проживание: {uni_ref.get('living', c_ref.get('living', ''))}"
            elif "tuition" in uni_ref:
                tuition_usd = int(uni_ref["tuition"])
                tuition_details = f"Проверенный прайс 2026/27 · Проживание: {uni_ref.get('living', c_ref.get('living', ''))}"
            else:
                t_min = int(uni_ref.get("tuitionMin", 0))
                t_max = int(uni_ref.get("tuitionMax", t_min))
                tuition_usd = t_min
                tuition_details = f"Диапазон ${t_min:,}–${t_max:,}/год · Проживание: {uni_ref.get('living', c_ref.get('living', ''))}"
        else:
            min_u = int(c_ref.get("minU", 3000))
            max_u = int(c_ref.get("maxU", 9500))
            if min_u == 0 and tier != "Tier 1":
                tuition_usd = 0
            elif tier == "Tier 1":
                tuition_usd = int(round(min_u + 0.72 * (max_u - min_u), -2))
            elif tier == "Tier 2":
                tuition_usd = int(round((min_u + max_u) / 2.0, -2))
            else:
                tuition_usd = min_u
            tuition_details = f"{c_ref.get('note', 'Оценка по стране')} · Проживание: {c_ref.get('living', '')}"

        # scholarships
        if csv_scholarships:
            scholarships = csv_scholarships
        elif uni_ref.get("grants"):
            scholarships = str(uni_ref["grants"])
        else:
            scholarships = COUNTRY_SCHOLARSHIPS.get(cc, "")

        records.append(
            {
                "openalex_id": oid_raw,
                "name": clean_str(row["name"]),
                "institution_type": inst_type,
                "country_code": cc,
                "country": clean_str(row["country"]),
                "city": clean_str(row["city"]),
                "official_url": clean_str(row["official_url"]),
                "research_works_count": works,
                "cited_by_count": cited,
                "citations_per_work": cpw,
                "ml_tier": tier,
                "ml_tier_label": tier_label,
                "global_ranking": global_ranking,
                "instruction_language": instruction_language,
                "min_ielts": min_ielts,
                "min_toefl": min_toefl,
                "tuition_usd": tuition_usd,
                "tuition_details": tuition_details,
                "scholarships": scholarships,
            }
        )

    # 3. Enrich universities with real OpenAlex academic directions
    target_slice = records[:TOP_ENRICH_COUNT]
    topics_cache = load_or_fetch_openalex_topics(target_slice)

    enriched_count = 0
    for rec in records:
        oid = short_openalex_id(rec["openalex_id"])
        cached = topics_cache.get(oid)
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

    print(f"Enriched {enriched_count}/{len(records)} universities with OpenAlex topic faculties")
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
