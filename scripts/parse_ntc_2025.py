#!/usr/bin/env python3
"""
Парсер официальных таблиц НТЦ (ММТ Таджикистана) из Excel (.xlsx/.xls) в чистый JSON
без потери колонок и без выдуманных ML-предсказаний.

Режимы:
1. Основной конкурс НТЦ 2025 (`--main data/ntc_2025.xlsx`):
   Автоматически распознаёт все колонки таблицы распределения / плана приёма НТЦ
   (кластер, код, специальность, вуз, город, форма обучения, бюджет/контракт, цена,
   язык, план приёма, реальный проходной балл 2025), сохраняет нераспознанные колонки
   в `extra` (нулевая потеря данных!) и пишет `public/data/ntc_2025_main.json`.
2. Второй шанс / Август / Недобор (`data/dataset_mmt_2026.xlsx`):
   Парсит 808 программ 4-го тура НТЦ без потери колонок, подтягивает переводы RU/TJ
   из `data/specialties_ru.json` и контакты из `public/data/uni_contacts.json`,
   записывает `public/data/mmt_second_chance.json`.

Запуск:
    python scripts/parse_ntc_2025.py
    python scripts/parse_ntc_2025.py --main data/ntc_2025.xlsx
"""

from __future__ import annotations

import argparse
import datetime
import json
import re
import sys
import unicodedata
from pathlib import Path
from typing import Any

import openpyxl

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
PUBLIC_DATA_DIR = ROOT / "public" / "data"

LEGACY_TJ = str.maketrans({
    "Ќ": "Қ", "ќ": "қ",
    "Ѓ": "Ғ", "ѓ": "ғ",
    "Њ": "Ҳ", "њ": "ҳ",
    "Ї": "Ӣ", "ї": "ӣ",
    "Ў": "Ӯ", "ў": "ӯ",
    "Љ": "Ҷ", "љ": "ҷ",
    "Һ": "Ҳ", "һ": "ҳ",
})

COLUMN_ALIASES: dict[str, list[str]] = {
    "combo_id": ["combo_id", "id", "№", "номер", "рақам", "код комбинатсия", "комбинация"],
    "level": ["level", "уровень", "зина", "тип вуза", "навъи муассиса"],
    "cluster": ["cluster", "кластер", "гурӯҳи ихтисос", "гӯрӯҳ", "группа специальностей"],
    "code": ["code", "код", "рамз", "шифр", "рамзи ихтисос", "код специальности"],
    "specialty": ["specialty", "специальность", "ихтисос", "направление", "номи ихтисос", "программа"],
    "name_ru": ["name_ru", "специальность (ru)", "название (рус)", "русское название"],
    "university": ["university", "вуз", "муассиса", "донишгоҳ", "учебное заведение", "мток", "мтк"],
    "city": ["city", "город", "шаҳр", "минтақа", "регион"],
    "study_form": ["study_form", "форма", "шакли таҳсил", "форма обучения", "рӯзона"],
    "tuition_type": ["tuition_type", "оплата", "навъи таҳсил", "ройгон", "пулакӣ", "бюджет", "основа", "шакли пардохт"],
    "price_tjs": ["price_tjs", "цена", "арзиш", "маблағ", "стоимость", "контракт", "сомонӣ"],
    "language": ["language", "язык", "забон", "забони таҳсил", "язык обучения"],
    "vacant_seats": ["vacant_seats", "места", "нақша", "ҷой", "план приёма", "вакант", "количество мест", "план"],
    "passing_score_2025": [
        "passing_score_2025", "min_score_prev", "min_score", "passing_score", "cutoff",
        "проходной", "проходной балл", "холи гузариш", "бали гузариш", "бал гузариш",
        "холи ҳадди ақал", "порог", "балл 2025", "хол 2025", "итог 2025",
    ],
}


def clean_str(val: Any) -> str:
    if val is None:
        return ""
    s = unicodedata.normalize("NFC", str(val)).replace("\u00ad", "").replace("\ufeff", "")
    s = s.translate(LEGACY_TJ)
    return re.sub(r"\s+", " ", s).strip()


def norm_header(val: Any) -> str:
    s = clean_str(val).lower().replace("ё", "е")
    return re.sub(r"[^a-zа-я0-9ғӣқӯҳҷ_]+", " ", s).strip()


def to_int_or_none(val: Any) -> int | None:
    if val is None or val == "":
        return None
    if isinstance(val, bool):
        return None
    if isinstance(val, (int, float)):
        return int(round(val))
    m = re.search(r"-?\d+(?:[.,]\d+)?", str(val).replace(" ", ""))
    if not m:
        return None
    try:
        return int(round(float(m.group(0).replace(",", "."))))
    except ValueError:
        return None


def norm_tuition_type(raw: str, price: int | None) -> str:
    low = raw.lower()
    if any(k in low for k in ["budget", "бюджет", "ройгон", "бесплат", "грант", "квот"]):
        return "budget"
    if any(k in low for k in ["contract", "контракт", "договор", "пулак", "шартном", "платн"]):
        return "contract"
    if price is not None and price == 0:
        return "budget"
    return "contract"


def load_ru_translations() -> dict[str, str]:
    p = DATA_DIR / "specialties_ru.json"
    if not p.exists():
        return {}
    raw = json.loads(p.read_text(encoding="utf-8"))
    if isinstance(raw, dict):
        return {clean_str(k): clean_str(v) for k, v in raw.items() if k and v}
    return {}


def load_uni_contacts() -> dict[str, dict[str, str]]:
    p = PUBLIC_DATA_DIR / "uni_contacts.json"
    if not p.exists():
        return {}
    raw = json.loads(p.read_text(encoding="utf-8"))
    idx: dict[str, dict[str, str]] = {}
    items = raw if isinstance(raw, list) else raw.get("items", []) if isinstance(raw, dict) else []
    for item in items:
        if not isinstance(item, dict):
            continue
        name = clean_str(item.get("university") or item.get("name") or "")
        if name:
            idx[name.lower()] = {
                "inst_address": clean_str(item.get("address") or item.get("inst_address") or ""),
                "inst_phone": clean_str(item.get("phone") or item.get("inst_phone") or ""),
            }
    return idx


def detect_header_row_and_map(ws) -> tuple[int, list[str], dict[int, str], dict[int, str]]:
    best_row = 1
    best_score = -1
    best_headers: list[str] = []
    best_map: dict[int, str] = {}
    best_unmapped: dict[int, str] = {}

    scan_limit = min(15, ws.max_row)
    for r in range(1, scan_limit + 1):
        headers = [clean_str(ws.cell(r, c).value) for c in range(1, ws.max_column + 1)]
        col_map: dict[int, str] = {}
        unmapped: dict[int, str] = {}
        used_fields: set[str] = set()
        for ci, h in enumerate(headers):
            nh = norm_header(h)
            if not nh:
                continue
            matched_field = None
            for field, aliases in COLUMN_ALIASES.items():
                if field in used_fields:
                    continue
                if nh in aliases or any(alias in nh for alias in aliases if len(alias) >= 4):
                    matched_field = field
                    break
            if matched_field:
                col_map[ci] = matched_field
                used_fields.add(matched_field)
            else:
                unmapped[ci] = h
        score = len(col_map)
        if score > best_score:
            best_score = score
            best_row = r
            best_headers = headers
            best_map = col_map
            best_unmapped = unmapped

    return best_row, best_headers, best_map, best_unmapped


def parse_excel_file(
    xlsx_path: Path,
    ru_map: dict[str, str],
    contacts: dict[str, dict[str, str]],
    source_mode: str,
) -> dict[str, Any]:
    wb = openpyxl.load_workbook(xlsx_path, data_only=True)
    # Выбираем лист с наибольшим числом строк (основная таблица специальностей)
    ws = max(wb.worksheets, key=lambda s: s.max_row)
    header_row, raw_headers, col_map, unmapped_cols = detect_header_row_and_map(ws)

    items: list[dict[str, Any]] = []
    with_score = 0
    auto_id = 100001

    for r in range(header_row + 1, ws.max_row + 1):
        row_vals = [ws.cell(r, c).value for c in range(1, ws.max_column + 1)]
        if not any(v is not None and str(v).strip() != "" for v in row_vals):
            continue

        rec: dict[str, Any] = {}
        extra: dict[str, Any] = {}
        for ci, val in enumerate(row_vals):
            if ci in col_map:
                rec[col_map[ci]] = val
            elif ci in unmapped_cols and val is not None and str(val).strip() != "":
                extra[unmapped_cols[ci]] = clean_str(val)

        spec_tj = clean_str(rec.get("specialty"))
        uni = clean_str(rec.get("university"))
        if not spec_tj and not uni:
            continue

        combo_id = to_int_or_none(rec.get("combo_id"))
        if combo_id is None:
            combo_id = auto_id
            auto_id += 1

        cluster = to_int_or_none(rec.get("cluster")) or 1
        price_tjs = to_int_or_none(rec.get("price_tjs"))
        vacant_seats = to_int_or_none(rec.get("vacant_seats"))
        passing_score = to_int_or_none(rec.get("passing_score_2025"))
        if passing_score is not None and passing_score <= 0:
            passing_score = None
        if passing_score is not None:
            with_score += 1

        tuition_type = norm_tuition_type(clean_str(rec.get("tuition_type")), price_tjs)
        if tuition_type == "budget" and price_tjs is None:
            price_tjs = 0

        name_ru = clean_str(rec.get("name_ru")) or ru_map.get(spec_tj) or spec_tj
        cinfo = contacts.get(uni.lower(), {})

        entry: dict[str, Any] = {
            "combo_id": combo_id,
            "level": clean_str(rec.get("level")) or "ВУЗ",
            "cluster": cluster,
            "code": clean_str(rec.get("code")),
            "specialty": spec_tj,
            "name_tj": spec_tj,
            "name_ru": name_ru,
            "university": uni,
            "city": clean_str(rec.get("city")),
            "study_form": clean_str(rec.get("study_form")) or "рӯзона",
            "tuition_type": tuition_type,
            "price_tjs": price_tjs,
            "language": clean_str(rec.get("language")),
            "vacant_seats": vacant_seats,
            "min_score_prev": passing_score,
            "passing_score_2025": passing_score,
            "inst_address": cinfo.get("inst_address", ""),
            "inst_phone": cinfo.get("inst_phone", ""),
            "source_mode": source_mode,
        }
        if extra:
            entry["extra"] = extra
        items.append(entry)

    meta = {
        "status": "ready" if items else "empty",
        "source_file": xlsx_path.name,
        "sheet_name": ws.title,
        "header_row": header_row,
        "source_columns": [h for h in raw_headers if h],
        "mapped_columns": {raw_headers[ci]: field for ci, field in col_map.items()},
        "preserved_extra_columns": list(unmapped_cols.values()),
        "total_rows": len(items),
        "with_passing_score_2025": with_score,
        "parsed_at": datetime.date.today().isoformat(),
    }
    return {"meta": meta, "items": items}


def find_ntc_2025_excel(explicit_path: str | None) -> Path | None:
    if explicit_path:
        p = Path(explicit_path)
        if not p.is_absolute():
            p = ROOT / p
        return p if p.exists() else None
    candidates = sorted(DATA_DIR.glob("*.xlsx")) + sorted(DATA_DIR.glob("*.xls"))
    for p in candidates:
        low = p.name.lower()
        if "world_universities" in low or "dataset_mmt_2026" in low:
            continue
        if any(tok in low for tok in ["2025", "ntc", "ммт", "mmt", "тақсим", "таксим", "план", "итог", "балл"]):
            return p
    return None


def main() -> None:
    parser = argparse.ArgumentParser(description="Парсер таблиц НТЦ (ММТ) из Excel в JSON без потери колонок.")
    parser.add_argument("--main", help="Путь к Excel-файлу основного конкурса НТЦ 2025 (.xlsx)")
    parser.add_argument(
        "--second-chance",
        default=str(DATA_DIR / "dataset_mmt_2026.xlsx"),
        help="Путь к Excel-файлу второго шанса / 4-го тура (по умолчанию data/dataset_mmt_2026.xlsx)",
    )
    args = parser.parse_args()

    ru_map = load_ru_translations()
    contacts = load_uni_contacts()
    PUBLIC_DATA_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Второй шанс (Август / Недобор — 808 программ)
    sc_path = Path(args.second_chance)
    if sc_path.exists():
        sc_data = parse_excel_file(sc_path, ru_map, contacts, source_mode="second_chance")
        out_sc = PUBLIC_DATA_DIR / "mmt_second_chance.json"
        out_sc.write_text(json.dumps(sc_data, ensure_ascii=False, indent=2), encoding="utf-8")
        m = sc_data["meta"]
        print(
            f"[OK] Second Chance -> {out_sc.name}: {m['total_rows']} строк, "
            f"колонок {len(m['mapped_columns'])}/{len(m['source_columns'])} "
            f"(extra: {len(m['preserved_extra_columns'])}), порогов 2025: {m['with_passing_score_2025']}"
        )
    else:
        print(f"[WARN] Файл второго шанса не найден: {sc_path}")

    # 2. Основной конкурс (НТЦ 2025)
    main_xlsx = find_ntc_2025_excel(args.main)
    out_main = PUBLIC_DATA_DIR / "ntc_2025_main.json"
    if main_xlsx and main_xlsx.exists():
        main_data = parse_excel_file(main_xlsx, ru_map, contacts, source_mode="ntc_main")
        out_main.write_text(json.dumps(main_data, ensure_ascii=False, indent=2), encoding="utf-8")
        m = main_data["meta"]
        print(
            f"[OK] NTC Main 2025 -> {out_main.name}: {m['total_rows']} строк, "
            f"колонок {len(m['mapped_columns'])}/{len(m['source_columns'])} "
            f"(extra: {len(m['preserved_extra_columns'])}), порогов 2025: {m['with_passing_score_2025']}"
        )
    else:
        placeholder = {
            "meta": {
                "status": "awaiting_excel",
                "expected_path": "data/ntc_2025.xlsx",
                "total_rows": 0,
                "with_passing_score_2025": 0,
                "parsed_at": datetime.date.today().isoformat(),
            },
            "items": [],
        }
        out_main.write_text(json.dumps(placeholder, ensure_ascii=False, indent=2), encoding="utf-8")
        print(
            f"[INFO] Excel основного конкурса НТЦ 2025 не найден в data/. "
            f"Создан чистый манифест {out_main.name} (status=awaiting_excel). "
            f"Поместите файл в data/ntc_2025.xlsx и запустите: python scripts/parse_ntc_2025.py --main data/ntc_2025.xlsx"
        )


if __name__ == "__main__":
    main()
