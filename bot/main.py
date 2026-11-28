#!/usr/bin/env python3
"""
Studex — Telegram-бот на aiogram 3 (Mini App + структурированная шпаргалка + карточки вузов + лиды).

Общая база данных SQLite с веб-сервером (data/navigator.db):
  - user_saved_programs : сохранённые программы ММТ и зарубежные вузы пользователя
  - specialties + institutions + world_institutions : полные карточки вузов и программ
  - shpar_drafts : черновики шпаргалки из веб-браузера (?start=s_<token>)
  - abroad_leads : заявки с атомарным закреплением за партнёром («Забрать лид в работу»)
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import sqlite3
import sys
from pathlib import Path
from urllib.parse import quote

from aiogram import Bot, Dispatcher, F
from aiogram.filters import Command, CommandObject, CommandStart
from aiogram.types import (
    BotCommand,
    CallbackQuery,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    Message,
    WebAppInfo,
)

ROOT = Path(__file__).resolve().parent.parent


def load_env(path: Path) -> None:
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        os.environ.setdefault(key.strip(), val.strip().strip('"').strip("'"))


load_env(ROOT / ".env")

BOT_TOKEN = (os.getenv("BOT_TOKEN") or "").strip()
WEBAPP_URL = (os.getenv("WEBAPP_URL") or "https://studex-4myq.onrender.com").strip()
ADMIN_CHAT_ID = (os.getenv("ADMIN_CHAT_ID") or "").strip()
PARTNER_CHANNEL_ID = (os.getenv("PARTNER_CHANNEL_ID") or "").strip()
DB_PATH = (ROOT / (os.getenv("DB_PATH") or "data/navigator.db")).resolve()

MAX_MSG_LEN = 3900

START_TEXT = (
    "Studex — твой навигатор поступления.\n"
    "Подбери до 12 специальностей ММТ или найди вуз за границей с оценкой шансов и стоимости."
)
SHARE_QUERY = (
    "Studex — навигатор поступления! "
    "Подбери 12 специальностей ММТ или найди вуз за границей за 1 минуту."
)

CLUSTERS_INFO: dict[int, dict[str, str]] = {
    1: {
        "name": "Естественный и технический",
        "comp_a": "Математика (проф.), Физика, Химия + Таджикский язык (баз.)",
        "comp_b": "Математика, Физика, Основы информатики (после 9 кл.)",
    },
    2: {
        "name": "Экономика и география",
        "comp_a": "Математика (проф.), География, Иностранный язык + Таджикский язык (баз.)",
        "comp_b": "Математика, География, Обществоведение (после 9 кл.)",
    },
    3: {
        "name": "Филология, педагогика и искусство",
        "comp_a": "Таджикский язык и литература (проф.), История / Иностранный язык",
        "comp_b": "Таджикский язык, Литература, История (после 9 кл.)",
    },
    4: {
        "name": "Обществоведение и право",
        "comp_a": "История (проф.), Основы государства и права, Иностранный язык + Таджикский язык (баз.)",
        "comp_b": "История, Основы государства и права, Таджикский язык (после 9 кл.)",
    },
    5: {
        "name": "Медицина, биология и спорт",
        "comp_a": "Химия (проф.), Биология (проф.), Физика + Таджикский язык (баз.)",
        "comp_b": "Химия, Биология, Естествознание (после 9 кл.)",
    },
}

STUDY_FORM_LABELS = {
    "рӯзона": "Очная (рӯзона)",
    "ғоибона": "Заочная (ғоибона)",
    "фосилавӣ": "Дистанционная (фосилавӣ)",
    "шабона": "Вечерняя (шабона)",
}

LANG_LABELS = {
    "тоҷикӣ": "тадж.",
    "русӣ": "рус.",
    "англисӣ": "англ.",
    "ӯзбекӣ": "узб.",
}

TJ_UNI_SHORT: list[tuple[str, str]] = [
    ("Донишгоҳи миллии Тоҷикистон", "ТНУ"),
    ("Донишгоҳи давлатии тиббии Тоҷикистон", "ТГМУ"),
    ("Донишгоҳи давлатии тиббии Хатлон", "ХГМУ"),
    ("Донишгоҳи техникии Тоҷикистон", "ТТУ"),
    ("Донишгоҳи (славянии) Россия ва Тоҷикистон", "РТСУ"),
    ("Донишгоҳи технологии Тоҷикистон", "ТУТ"),
    ("Донишгоҳи давлатии омӯзгории Тоҷикистон", "ТГПУ"),
    ("Донишгоҳи аграрии Тоҷикистон", "ТАУ"),
    ("Донишгоҳи давлатии молия ва иқтисоди Тоҷикистон", "ТГФЭУ"),
    ("Донишгоҳи давлатии тиҷорати Тоҷикистон", "ТГУК"),
    ("Донишгоҳи байналмилалии сайёҳӣ ва соҳибкории Тоҷикистон", "МУТПТ"),
    ("Донишгоҳи байналмилалии забонҳои хориҷии Тоҷикистон", "ТГИЯ"),
    ("Академияи идоракунии давлатии", "АГУ"),
    ("Донишгоҳи Осиёи Марказӣ", "УЦА"),
    ("Донишгоҳи давлатии Хуҷанд", "ХГУ"),
    ("Донишгоҳи давлатии ҳуқуқ, бизнес ва сиёсати Тоҷикистон", "ТГУПБП"),
    ("Донишгоҳи давлатии Бохтар", "БГУ"),
    ("Донишгоҳи давлатии Кӯлоб", "КГУ"),
    ("Донишгоҳи давлатии Данғара", "ДГУ"),
    ("Донишгоҳи давлатии Хоруғ", "ХорГУ"),
    ("Донишкадаи политехникии", "ХПИТТУ"),
    ("Ломоносов", "МГУ Душанбе"),
    ("МИСиС", "МИСиС"),
    ("энергетикии Москва", "МЭИ Душанбе"),
]

TJ_UNI_WEBSITES: dict[str, str] = {
    "Донишгоҳи миллии Тоҷикистон": "https://tnu.tj",
    "Донишгоҳи давлатии тиббии Тоҷикистон ба номи Абуалӣ ибни Сино": "https://tajmedun.tj",
    "Донишгоҳи техникии Тоҷикистон ба номи академик М. С. Осимӣ": "https://ttu.tj",
    "Донишгоҳи (славянии) Россия ва Тоҷикистон": "https://rtsu.tj",
    "Донишгоҳи технологии Тоҷикистон": "https://tut.tj",
    "Донишгоҳи давлатии омӯзгории Тоҷикистон ба номи Садриддин Айнӣ": "https://tgpu.tj",
    "Донишгоҳи аграрии Тоҷикистон ба номи Шириншоҳ Шоҳтемур": "https://tajagroun.tj",
    "Донишгоҳи давлатии молия ва иқтисоди Тоҷикистон": "https://tgfeu.tj",
    "Донишгоҳи давлатии тиҷорати Тоҷикистон": "https://tguk.tj",
    "Донишгоҳи байналмилалии сайёҳӣ ва соҳибкории Тоҷикистон": "https://iutet.tj",
    "Донишгоҳи байналмилалии забонҳои хориҷии Тоҷикистон ба номи Сотим Улуғзода": "https://ddzt.tj",
    "Академияи идоракунии давлатии назди Президенти Ҷумҳурии Тоҷикистон": "https://apa.tj",
    "Донишгоҳи Осиёи Марказӣ": "https://ucentralasia.org",
    "Донишгоҳи давлатии Хуҷанд ба номи академик Бобоҷон Ғафуров": "https://hgu.tj",
    "Донишгоҳи давлатии ҳуқуқ, бизнес ва сиёсати Тоҷикистон": "https://tsulbp.tj",
    "Донишгоҳи давлатии Бохтар ба номи Носири Хусрав": "https://nosirikhusrav.tj",
    "Донишгоҳи давлатии Кӯлоб ба номи Абӯабдуллоҳи Рӯдакӣ": "https://kgu.tj",
    "Донишгоҳи давлатии Данғара": "https://dsu.tj",
    "Донишгоҳи давлатии Хоруғ ба номи Моёншо Назаршоев": "https://khogu.tj",
    "Донишгоҳи давлатии тиббии Хатлон": "https://khatmedun.tj",
    "Донишкадаи политехникии Донишгоҳи техникии Тоҷикистон ба номи академик М. С. Осимӣ дар шаҳри Хуҷанд": "https://kpitu.tj",
    "Донишкадаи иқтисод ва савдои Донишгоҳи давлатии тиҷорати Тоҷикистон дар шаҳри Хуҷанд": "https://iet.tj",
    "Донишкадаи кӯҳӣ-металлургии Тоҷикистон": "https://gmit.tj",
    "Донишкадаи энергетикии Тоҷикистон": "https://tpei.tj",
    "Донишкадаи давлатии фарҳанг ва санъати Тоҷикистон ба номи Мирзо Турсунзода": "https://ddfst.tj",
    "Донишкадаи давлатии санъати тасвирӣ ва дизайни Тоҷикистон": "https://ddstdt.tj",
    "Донишкадаи тарбияи ҷисмонии Тоҷикистон ба номи С. Раҳимов": "https://tajsport.tj",
    "Филиали Донишгоҳи давлатии Москва ба номи М. В. Ломоносов дар шаҳри Душанбе": "https://msu.tj",
    'Филиали Донишгоҳи миллии таҳқиқотии технологӣ "МИСиС" дар шаҳри Душанбе': "https://df.misis.ru",
    'Филиали "Донишгоҳи миллии тадқиқотӣ"-и Донишкадаи энергетикии Москва дар шаҳри Душанбе': "https://dfmpei.tj",
}

ABROAD_UNI_PRICES_2026: dict[str, dict[str, str]] = {
    "I63966007":  {"tuition": "$66,720/год", "living": "~$26,040/год (полная стоимость ~$92,760/год)", "grants": "Need-blind · Гранты до 100%"},
    "I136199984": {"tuition": "$59,320/год", "living": "~$27,600/год (полная стоимость ~$86,920/год)", "grants": "Need-blind · Гранты до 100%"},
    "I97018004":  {"tuition": "$67,730/год", "living": "~$26,400/год (полная стоимость ~$94,130/год)", "grants": "Need-based · Гранты до 100%"},
    "I122411786": {"tuition": "$65,900/год", "living": "~$24,800/год (полная стоимость ~$90,700/год)", "grants": "Need-based · Гранты до 100%"},
    "I20089843":  {"tuition": "$65,210/год", "living": "~$23,900/год (полная стоимость ~$89,110/год)", "grants": "Need-blind · Гранты до 100%"},
    "I32971472":  {"tuition": "$69,900/год", "living": "~$24,500/год (полная стоимость ~$94,400/год)", "grants": "Need-blind · Гранты до 100%"},
    "I78577930":  {"tuition": "$71,170/год", "living": "~$24,800/год (полная стоимость ~$95,970/год)", "grants": "Need-based гранты по CSS Profile"},
    "I40120149":  {"tuition": "$48,600–$65,000/год", "living": "~$19,500/год", "grants": "Reach Oxford / Clarendon (до 100%)"},
    "I241749":    {"tuition": "$47,500–$75,000/год", "living": "~$19,200/год", "grants": "Cambridge Trust Scholarships"},
    "I47508984":  {"tuition": "$53,000/год", "living": "~$21,500/год", "grants": "President’s Undergraduate Scholarships"},
    "I45129253":  {"tuition": "$43,500/год", "living": "~$21,000/год", "grants": "UCL Global Undergraduate Scholarship (100%)"},
    "I185261750": {"tuition": "$46,200/год", "living": "~$16,800/год", "grants": "Lester B. Pearson Scholarship (100%)"},
    "I35440088":  {"tuition": "$1,750/год", "living": "~$22,000/год", "grants": "Гос. субсидия Швейцарии + ESOP"},
    "I62916508":  {"tuition": "$4,500–$6,800/год", "living": "~$14,500/год", "grants": "DAAD / Deutschlandstipendium"},
    "I887968799": {"tuition": "$720/год", "living": "~$12,500/год", "grants": "Гос. вуз ФРГ (семестровый взнос) · DAAD"},
    "I8204097":   {"tuition": "$350/год", "living": "~$14,500/год", "grants": "Гос. вуз ФРГ (бесплатное обучение) · DAAD"},
    "I93860229":  {"tuition": "$4,200/год", "living": "~$11,500/год", "grants": "DSU Lombardy (100% грант + стипендия)"},
    "I9360294":   {"tuition": "$3,600/год", "living": "~$10,500/год", "grants": "ER.GO (100% грант по доходу семьи)"},
    "I21250087":  {"tuition": "$0 (чешск.) / $6,500/год (англ.)", "living": "~$8,500/год", "grants": "На чешском языке — бесплатное гос. обучение"},
    "I19880235":  {"tuition": "$5,200/год", "living": "~$3,800/год", "grants": "Квота Правительства РФ (100% бюджет для РТ)"},
    "I118501908": {"tuition": "$5,000/год", "living": "~$4,200/год", "grants": "Гранты НИУ ВШЭ до 100% + Квота РФ"},
    "I153845743": {"tuition": "$4,800/год", "living": "~$3,200/год", "grants": "Квота Правительства РФ + Phystech"},
    "I173089394": {"tuition": "$4,100/год", "living": "~$3,400/год", "grants": "Квота РФ + ITMO Open Scholarship"},
    "I177537411": {"tuition": "$4,300/год", "living": "~$3,400/год", "grants": "Квота Россотрудничества (100% бюджет)"},
    "I60559429":  {"tuition": "$0 по гранту (контракт $15,000/год)", "living": "~$3,200/год (кампус в Астане)", "grants": "Abay Kunanbayev / NU Grant (покрывает 100% у 95% студентов)"},
    "I157485424": {"tuition": "Полный грант · $0/год", "living": "~$4,800/год (стипендия ~$300/мес)", "grants": "KAIST International Scholarship (100% грант)"},
    "I139264467": {"tuition": "$5,200/год", "living": "~$7,200/год", "grants": "GKS (Global Korea Scholarship — 100%)"},
    "I99065089":  {"tuition": "$4,200/год", "living": "~$4,500/год", "grants": "CSC / Beijing Government Scholarship"},
    "I20231570":  {"tuition": "$4,200/год", "living": "~$4,600/год", "grants": "CSC Chinese Government Scholarship"},
    "I74801974":  {"tuition": "$3,600/год", "living": "~$9,800/год", "grants": "MEXT Scholarship (100% грант)"},
    "I165932596": {"tuition": "$29,500/год", "living": "~$13,500/год", "grants": "ASEAN / Science & Technology Scholarship"},
}

ABROAD_COUNTRY_COSTS: dict[str, tuple[str, str]] = {
    "US": ("~$35,000–$65,000/год", "~$18,000–$25,000/год"),
    "GB": ("~$24,000–$48,000/год", "~$15,000–$20,000/год"),
    "CA": ("~$22,000–$45,000/год", "~$13,000–$18,000/год"),
    "AU": ("~$25,000–$45,000/год", "~$16,000–$21,000/год"),
    "SG": ("~$22,000–$38,000/год", "~$12,000–$16,000/год"),
    "DE": ("$0–$3,000/год (гос. вузы)", "~$11,000–$14,000/год"),
    "AT": ("~$1,600–$3,500/год", "~$11,000–$14,000/год"),
    "CH": ("~$1,700–$4,500/год", "~$20,000–$25,000/год"),
    "CZ": ("$0 (чешск.) / ~$3,500–$7,500/год", "~$7,500–$10,000/год"),
    "IT": ("~$1,500–$4,500/год", "~$9,000–$12,500/год"),
    "ES": ("~$2,000–$6,500/год", "~$9,500–$13,000/год"),
    "FR": ("~$3,000–$6,000/год", "~$10,500–$14,000/год"),
    "NL": ("~$10,000–$18,500/год", "~$12,000–$15,500/год"),
    "PL": ("~$2,500–$5,500/год", "~$6,500–$9,000/год"),
    "HU": ("~$3,500–$7,500/год", "~$6,500–$8,500/год"),
    "TR": ("~$2,000–$8,000/год", "~$4,500–$7,000/год"),
    "RU": ("~$3,000–$7,000/год", "~$3,000–$5,000/год"),
    "KZ": ("~$2,000–$5,000/год", "~$2,800–$4,200/год"),
    "CN": ("~$2,800–$6,000/год", "~$3,500–$5,500/год"),
    "KR": ("~$4,500–$9,500/год", "~$6,000–$9,000/год"),
    "JP": ("~$3,800–$8,500/год", "~$8,000–$11,500/год"),
    "MY": ("~$3,500–$8,000/год", "~$4,000–$6,000/год"),
    "AE": ("~$10,000–$22,000/год", "~$9,000–$14,000/год"),
}

dp = Dispatcher()


def db_connect() -> sqlite3.Connection:
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    return con


def fmt_int(n: int | float) -> str:
    return f"{int(round(n)):,}".replace(",", " ")


def short_uni_label(uni: str) -> str:
    for needle, abbr in TJ_UNI_SHORT:
        if needle.lower() in uni.lower():
            return abbr
    words = uni.split()
    return " ".join(words[:2])[:14] if words else uni[:14]


def format_study_form(raw: str | None) -> str:
    if not raw:
        return "Очная"
    return STUDY_FORM_LABELS.get(raw.strip(), raw.strip())


def format_lang(raw: str | None) -> str:
    if not raw:
        return "уточняется"
    return ", ".join(LANG_LABELS.get(p.strip(), p.strip()) for p in raw.split(",") if p.strip())


def get_tj_dormitory(uni_name: str, level: str | None) -> str:
    low = uni_name.lower()
    if "осиёи марказӣ" in low:
        return "Кампус с проживанием на территории вуза"
    if "ғайридавлатӣ" in low:
        return "По запросу в приёмной комиссии"
    if (level or "ВУЗ") == "ВУЗ":
        return "Есть студенческое общежитие (для иногородних)"
    if "ҷумҳуриявӣ" in low or "давлатӣ" in low:
        return "Есть общежитие (места распределяет комиссия)"
    return "Уточняется в приёмной комиссии"


def get_abroad_costs(openalex_id: str | None, base_usd: str | None, country_code: str | None, inst_type: str | None) -> tuple[str, str, str | None]:
    """Возвращает (обучение Tuition, проживание и расходы, грантовая пометка)."""
    c_tuition, c_living = ABROAD_COUNTRY_COSTS.get(
        (country_code or "").upper(),
        ("~$2,500–$6,500/год", "~$4,000–$7,500/год") if inst_type == "College" else ("~$3,000–$9,500/год", "~$5,000–$9,000/год"),
    )
    if openalex_id and openalex_id in ABROAD_UNI_PRICES_2026:
        ref = ABROAD_UNI_PRICES_2026[openalex_id]
        return ref["tuition"], ref.get("living", c_living), ref.get("grants")
    if base_usd is not None and str(base_usd).strip() != "":
        raw = str(base_usd).strip().replace(" ", "")
        try:
            val = int(float(raw))
            t_str = "Полный грант · $0/год" if val == 0 else f"${val:,}/год"
        except ValueError:
            t_str = f"${base_usd}/год"
        return t_str, c_living, None
    return f"{c_tuition} — средняя цена по стране (без учета грантов)", c_living, None


def build_start_keyboard() -> InlineKeyboardMarkup:
    rows: list[list[InlineKeyboardButton]] = []
    if WEBAPP_URL.startswith("https://"):
        rows.append([InlineKeyboardButton(text="Открыть Studex", web_app=WebAppInfo(url=WEBAPP_URL))])
    rows.append([InlineKeyboardButton(text="📋 Моя шпаргалка и вузы", callback_data="open_saved")])
    rows.append([InlineKeyboardButton(text="Поделиться с одноклассниками", switch_inline_query=SHARE_QUERY)])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def fetch_saved_enriched(telegram_id: int) -> list[dict]:
    """Подтягивает сохранённые программы вместе с данными из specialties, institutions и world_institutions."""
    with db_connect() as con:
        rows = con.execute(
            """
            SELECT u.id, u.item_type, u.item_id, u.title, u.institution, u.price_info,
                   s.combo_id, s.level, s.cluster, s.code, s.specialty, s.university, s.city AS s_city,
                   s.study_form, s.tuition_type, s.price_tjs, s.language, s.vacant_seats, s.min_score_prev,
                   (SELECT MIN(s2.price_tjs) FROM specialties s2
                     WHERE s2.university = COALESCE(s.university, u.institution)
                       AND s2.tuition_type = 'contract' AND s2.price_tjs > 0) AS uni_min_price,
                   (SELECT MAX(s2.price_tjs) FROM specialties s2
                     WHERE s2.university = COALESCE(s.university, u.institution)
                       AND s2.tuition_type = 'contract' AND s2.price_tjs > 0) AS uni_max_price,
                   i.region AS inst_region, i.address AS inst_address, i.phone AS inst_phone,
                   w.name AS w_name, w.institution_type AS w_type, w.country_code AS w_cc,
                   w.country AS w_country, w.city AS w_city, w.official_url AS w_url,
                   w.instruction_language AS w_lang, w.min_ielts, w.min_toefl_ibt,
                   w.base_tuition_usd, w.scholarships_grants
              FROM user_saved_programs u
              LEFT JOIN specialties s
                     ON u.item_type = 'mmt' AND CAST(s.combo_id AS TEXT) = u.item_id
              LEFT JOIN institutions i
                     ON u.item_type = 'mmt' AND i.name = COALESCE(s.university, u.institution)
              LEFT JOIN world_institutions w
                     ON u.item_type = 'abroad' AND w.openalex_id = u.item_id
             WHERE u.telegram_id = ?
             ORDER BY CASE u.item_type WHEN 'mmt' THEN 0 ELSE 1 END, u.id ASC
            """,
            (telegram_id,),
        ).fetchall()
        return [dict(r) for r in rows]


def format_mmt_price_summary(r: dict) -> tuple[str, str]:
    """Возвращает (краткая строка цены для списка, диапазон по вузу)."""
    lo, hi = r.get("uni_min_price"), r.get("uni_max_price")
    if lo and hi:
        uni_range = f"{fmt_int(lo)} сомони/год" if lo == hi else f"{fmt_int(lo)}–{fmt_int(hi)} сомони/год"
    else:
        uni_range = "2 800–5 500 сомони/год" if (r.get("level") or "ВУЗ") == "ВУЗ" else "1 200–2 800 сомони/год"

    if r.get("tuition_type") == "budget":
        return "Бюджет (0 сомони/год)", uni_range
    if r.get("price_tjs"):
        return f"{fmt_int(r['price_tjs'])} сомони/год", uni_range
    if r.get("price_info"):
        return r["price_info"], uni_range
    return f"{uni_range} (ориентир за год)", uni_range


def build_saved_summary_chunks(telegram_id: int, intro: str = "") -> tuple[list[str], InlineKeyboardMarkup]:
    """Формирует 1 или несколько сообщений (до 3900 симв.) со сводкой шпаргалки + inline-кнопки карточек."""
    items = fetch_saved_enriched(telegram_id)
    if not items:
        kb_rows: list[list[InlineKeyboardButton]] = []
        if WEBAPP_URL.startswith("https://"):
            kb_rows.append([InlineKeyboardButton(text="Открыть Studex", web_app=WebAppInfo(url=WEBAPP_URL))])
        return (
            [
                "У тебя пока нет сохранённых программ.\n"
                "Открой Studex, выбери специальности ММТ или зарубежные вузы и нажми «+ В шпаргалку»."
            ],
            InlineKeyboardMarkup(inline_keyboard=kb_rows),
        )

    mmt_items = [x for x in items if x["item_type"] == "mmt"][:12]
    abroad_items = [x for x in items if x["item_type"] == "abroad"]

    blocks: list[str] = []
    info_buttons: list[InlineKeyboardButton] = []

    if intro:
        blocks.append(intro.strip())

    if mmt_items:
        blocks.append(f"📋 БЛАНК ММТ — ТАДЖИКИСТАН ({len(mmt_items)}/12):")
        for idx, r in enumerate(mmt_items, start=1):
            uni = r.get("university") or r["institution"]
            spec = r.get("specialty") or r["title"]
            code = r.get("code") or r["item_id"]
            score_str = f"{r['min_score_prev']:g} б." if r.get("min_score_prev") is not None else "ожидается НТЦ"
            price_str, _ = format_mmt_price_summary(r)
            block = (
                f"{idx:02d}. Код {code} (ID {r['item_id']}) — {spec}\n"
                f"   🏛 {uni}\n"
                f"   📊 Проходной: {score_str} · 💰 {price_str}"
            )
            blocks.append(block)

            short_u = short_uni_label(uni)
            short_s = spec[:13] + ("…" if len(spec) > 13 else "")
            btn_label = f"ℹ️ {idx}. {short_u} — {short_s}"
            info_buttons.append(
                InlineKeyboardButton(text=btn_label[:42], callback_data=f"info_saved:{r['id']}:{idx}")
            )

    if abroad_items:
        blocks.append(f"🌍 ЗАРУБЕЖНЫЕ ВУЗЫ ({len(abroad_items)}):")
        for a_idx, r in enumerate(abroad_items, start=1):
            name = r.get("w_name") or r["title"]
            loc = ", ".join(p for p in (r.get("w_country"), r.get("w_city")) if p) or r["institution"]
            if r.get("min_ielts"):
                req = f"IELTS {r['min_ielts']}+"
            elif r.get("min_toefl_ibt"):
                req = f"TOEFL {r['min_toefl_ibt']}+"
            else:
                req = "по анкете"
            t_disp, _, ref_grant = get_abroad_costs(r.get("item_id"), r.get("base_tuition_usd"), r.get("w_cc"), r.get("w_type"))
            g_str = r.get("scholarships_grants") or ref_grant
            grant_note = f" · 🎓 {g_str}" if g_str else ""
            block = (
                f"З-{a_idx:02d}. {name} ({loc})\n"
                f"   📊 Порог: {req} · 💰 {t_disp}{grant_note}"
            )
            blocks.append(block)

            short_n = name[:20] + ("…" if len(name) > 20 else "")
            btn_label = f"ℹ️ З-{a_idx}. {short_n}"
            info_buttons.append(
                InlineKeyboardButton(text=btn_label[:42], callback_data=f"info_saved:{r['id']}:{a_idx}")
            )

    blocks.append("👇 Нажми на кнопку вуза ниже, чтобы открыть полную карточку (адрес, предметы, общежитие и цены):")

    # Разбиваем на сообщения <= 3900 символов по границам блоков
    chunks: list[str] = []
    current = ""
    for b in blocks:
        candidate = f"{current}\n\n{b}" if current else b
        if len(candidate) > MAX_MSG_LEN and current:
            chunks.append(current)
            current = b
        else:
            current = candidate
    if current:
        chunks.append(current)

    # Inline-кнопки: по 2 в ряд (в Telegram лимит 100 кнопок — берём до 24 позиций)
    kb_rows: list[list[InlineKeyboardButton]] = []
    capped_info = info_buttons[:24]
    for i in range(0, len(capped_info), 2):
        kb_rows.append(capped_info[i : i + 2])

    action_row: list[InlineKeyboardButton] = []
    if mmt_items:
        action_row.append(InlineKeyboardButton(text="📄 Бланк ММТ с контактами", callback_data="export_mmt"))
    action_row.append(InlineKeyboardButton(text="🗑 Удалить позиции", callback_data="manage_saved"))
    kb_rows.append(action_row)

    if WEBAPP_URL.startswith("https://"):
        kb_rows.append([InlineKeyboardButton(text="🌐 Открыть Studex", web_app=WebAppInfo(url=WEBAPP_URL))])

    return chunks, InlineKeyboardMarkup(inline_keyboard=kb_rows)


async def send_saved_summary(message: Message, telegram_id: int, intro: str = "") -> None:
    chunks, kb = build_saved_summary_chunks(telegram_id, intro=intro)
    for i, chunk in enumerate(chunks):
        is_last = i == len(chunks) - 1
        await message.answer(chunk, reply_markup=kb if is_last else None)


def build_program_detail_card(telegram_id: int, row_id: int, prio: int) -> tuple[str, InlineKeyboardMarkup] | None:
    items = fetch_saved_enriched(telegram_id)
    target = next((x for x in items if x["id"] == row_id), None)
    if not target:
        return None

    kb_rows: list[list[InlineKeyboardButton]] = []

    if target["item_type"] == "mmt":
        uni = target.get("university") or target["institution"]
        spec = target.get("specialty") or target["title"]
        code = target.get("code") or target["item_id"]
        combo_id = target.get("combo_id") or target["item_id"]
        level = target.get("level") or "ВУЗ"
        cluster = int(target.get("cluster") or 1)
        cl = CLUSTERS_INFO.get(cluster, CLUSTERS_INFO[1])
        city = target.get("s_city") or target.get("inst_region") or "Таджикистан"
        addr = target.get("inst_address") or f"{city}, {uni}"
        phone = target.get("inst_phone") or "уточняется в НТЦ"
        dorm = get_tj_dormitory(uni, level)
        form_str = format_study_form(target.get("study_form"))
        lang_str = format_lang(target.get("language"))
        is_budget = target.get("tuition_type") == "budget"
        basis = "Бюджет (бесплатно)" if is_budget else "Договор (контракт)"
        price_str, uni_range = format_mmt_price_summary(target)
        score_str = (
            f"{target['min_score_prev']:g} баллов ({'бюджет' if is_budget else 'договор'})"
            if target.get("min_score_prev") is not None
            else "ожидается публикация НТЦ (ориентируйтесь на конкурс прошлого года)"
        )
        seats_str = f" · План набора: {target['vacant_seats']} мест" if target.get("vacant_seats") is not None else ""

        text = (
            f"📌 ПРИОРИТЕТ #{prio:02d} · КАРТОЧКА ПРОГРАММЫ ММТ\n\n"
            f"🎓 Специальность: {spec}\n"
            f"🏛 Учебное заведение: {uni} ({level})\n"
            f"🔢 Код ММТ: {code} · ID комбинации: {combo_id}\n\n"
            f"📍 Город и адрес:\n"
            f"• Город: {city}\n"
            f"• Корпус: {addr}\n"
            f"• Приёмная комиссия: {phone}\n"
            f"• Общежитие: {dorm}\n\n"
            f"📝 Экзаменационные предметы (Кластер {cluster} — {cl['name']}):\n"
            f"• 11 класс (Компонент А): {cl['comp_a']}\n"
            f"• 9 класс (Компонент Б): {cl['comp_b']}\n\n"
            f"📊 Баллы, форма и стоимость:\n"
            f"• Основа и форма: {basis} · {form_str} · язык: {lang_str}{seats_str}\n"
            f"• Проходной балл: {score_str}\n"
            f"• Стоимость этой программы: {price_str}\n"
            f"• Средний контракт в вузе: {uni_range} (ориентир за год)"
        )

        url_btns: list[InlineKeyboardButton] = []
        site_url = TJ_UNI_WEBSITES.get(uni)
        if site_url:
            url_btns.append(InlineKeyboardButton(text="🌐 Сайт вуза", url=site_url))
        map_q = quote(addr or uni)
        url_btns.append(InlineKeyboardButton(text="📍 На карте 2GIS", url=f"https://2gis.tj/search/{map_q}"))
        kb_rows.append(url_btns)
    else:
        name = target.get("w_name") or target["title"]
        w_type = target.get("w_type") or "University"
        loc = ", ".join(p for p in (target.get("w_country"), target.get("w_city")) if p) or target["institution"]
        lang = target.get("w_lang") or "English / Национальный язык страны"
        if target.get("min_ielts"):
            reqs = f"IELTS от {target['min_ielts']}" + (f" / TOEFL iBT от {target['min_toefl_ibt']}" if target.get("min_toefl_ibt") else "")
        elif target.get("min_toefl_ibt"):
            reqs = f"TOEFL iBT от {target['min_toefl_ibt']}"
        else:
            reqs = "IELTS 5.5–6.5 / внутренний экзамен или программа Foundation"
        t_disp, living_disp, ref_grant = get_abroad_costs(
            target.get("item_id"), target.get("base_tuition_usd"), target.get("w_cc"), w_type
        )
        grants = target.get("scholarships_grants") or ref_grant or "Гранты и скидки проверяются по анкете (GPA + язык)"

        text = (
            f"🌍 ЗАРУБЕЖНЫЙ ВУЗ #{prio:02d} · ПОДРОБНАЯ КАРТОЧКА\n\n"
            f"🏛 Вуз: {name} ({w_type})\n"
            f"📍 Город и страна: {loc}\n"
            f"🏠 Общежитие / кампус: Доступна студенческая резиденция для иностранных студентов\n\n"
            f"📝 Вступительные требования:\n"
            f"• Языковой порог: {reqs}\n"
            f"• Базовые документы: Аттестат 11 кл. / диплом (GPA), мотивационное письмо, загранпаспорт\n"
            f"• Язык обучения: {lang} · Очная (Full-time)\n\n"
            f"💰 Финансовая картина (2026–2027):\n"
            f"• Обучение (Tuition): {t_disp}\n"
            f"• Проживание и расходы (ориентир): {living_disp}\n"
            f"• Стипендии и гранты: {grants}"
        )

        url_btns = []
        if target.get("w_url"):
            url_btns.append(InlineKeyboardButton(text="🌐 Официальный сайт", url=target["w_url"]))
        gmap_q = quote(f"{name} {loc}")
        url_btns.append(InlineKeyboardButton(text="📍 Google Maps", url=f"https://www.google.com/maps/search/?api=1&query={gmap_q}"))
        kb_rows.append(url_btns)

    kb_rows.append([InlineKeyboardButton(text="🗑 Удалить из шпаргалки", callback_data=f"del_from_card:{row_id}")])
    kb_rows.append([InlineKeyboardButton(text="← Назад к списку", callback_data="back_to_saved")])
    return text, InlineKeyboardMarkup(inline_keyboard=kb_rows)


def render_manage_delete_view(telegram_id: int) -> tuple[str, InlineKeyboardMarkup]:
    items = fetch_saved_enriched(telegram_id)
    if not items:
        chunks, kb = build_saved_summary_chunks(telegram_id)
        return chunks[0], kb

    lines = ["🗑 УПРАВЛЕНИЕ ШПАРГАЛКОЙ (нажми на номер, чтобы удалить позицию):", ""]
    del_btns: list[InlineKeyboardButton] = []
    for idx, r in enumerate(items, start=1):
        prefix = "ММТ" if r["item_type"] == "mmt" else "Зарубеж"
        lines.append(f"{idx:02d}. [{prefix}] {r['title']} — {r['institution']}")
        del_btns.append(InlineKeyboardButton(text=f"✕ #{idx:02d}", callback_data=f"del_saved:{r['id']}"))

    kb_rows: list[list[InlineKeyboardButton]] = []
    for i in range(0, len(del_btns[:32]), 4):
        kb_rows.append(del_btns[i : i + 4])
    kb_rows.append([InlineKeyboardButton(text="← Назад к списку шпаргалки", callback_data="back_to_saved")])
    return "\n".join(lines)[:MAX_MSG_LEN], InlineKeyboardMarkup(inline_keyboard=kb_rows)


def build_mmt_export_text(telegram_id: int) -> str:
    items = [x for x in fetch_saved_enriched(telegram_id) if x["item_type"] == "mmt"][:12]
    if not items:
        return "В твоём списке пока нет программ ММТ для экспорта."

    lines = [f"📄 ШПАРГАЛКА ДЛЯ БЛАНКА РЕГИСТРАЦИИ ММТ ({len(items)}/12):", ""]
    for idx, r in enumerate(items, start=1):
        uni = r.get("university") or r["institution"]
        spec = r.get("specialty") or r["title"]
        code = r.get("code") or r["item_id"]
        cluster = f" · Кл.{r['cluster']}" if r.get("cluster") else ""
        price_str, _ = format_mmt_price_summary(r)
        lines.append(f"{idx:02d}. Код {code} (ID {r['item_id']}{cluster}) — {spec}")
        lines.append(f"    Вуз: {uni} | {price_str}")
        if r.get("inst_address") or r.get("inst_phone"):
            contact = " | ".join(p for p in (r.get("inst_address"), r.get("inst_phone")) if p)
            lines.append(f"    Приёмная комиссия: {contact}")
    return "\n".join(lines)[:MAX_MSG_LEN]


def claim_draft(token: str, telegram_id: int, username: str) -> tuple[str, list[dict]]:
    """Переносит черновик из shpar_drafts в user_saved_programs и помечает использованным."""
    with db_connect() as con:
        draft = con.execute(
            "SELECT token, items_json, claimed_by_telegram_id FROM shpar_drafts WHERE token = ?",
            (token,),
        ).fetchone()
        if not draft:
            return "not_found", []
        owner = draft["claimed_by_telegram_id"]
        if owner is not None and owner != telegram_id:
            return "already_other", []

        try:
            items = json.loads(draft["items_json"])
        except json.JSONDecodeError:
            items = []

        if owner is None:
            for it in items:
                item_type = "abroad" if it.get("item_type") == "abroad" else "mmt"
                item_id = str(it.get("item_id") or "").strip()
                title = str(it.get("title") or "").strip()[:200]
                institution = str(it.get("institution") or "").strip()[:250]
                price_info = str(it.get("price_info") or "").strip()[:120]
                if not (item_id and title and institution):
                    continue
                con.execute(
                    """
                    INSERT INTO user_saved_programs
                        (telegram_id, username, item_type, item_id, title, institution, price_info)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT (telegram_id, item_type, item_id) DO UPDATE SET
                        username = excluded.username,
                        title = excluded.title,
                        institution = excluded.institution,
                        price_info = excluded.price_info
                    """,
                    (telegram_id, username, item_type, item_id, title, institution, price_info),
                )
            con.execute(
                "UPDATE shpar_drafts SET claimed_by_telegram_id = ? WHERE token = ?",
                (telegram_id, token),
            )
            return "ok", items
        return "already_mine", items


# ---------- Команды и интерактивные карточки ----------

@dp.message(CommandStart())
async def on_start(message: Message, command: CommandObject) -> None:
    arg = (command.args or "").strip()
    user = message.from_user

    if arg.startswith("s_") and user:
        status, _ = claim_draft(arg, user.id, user.username or "")
        if status == "not_found":
            await message.answer(
                "Ссылка на шпаргалку не найдена или устарела. Открой Studex и нажми «Сохранить в бот» ещё раз.",
                reply_markup=build_start_keyboard(),
            )
            return
        if status == "already_other":
            await message.answer(
                "Эта ссылка уже была использована другим аккаунтом. Создай новую в Studex.",
                reply_markup=build_start_keyboard(),
            )
            return

        intro = (
            "✅ Твоя шпаргалка Studex успешно сохранена в боте!"
            if status == "ok"
            else "📋 Твоя сохранённая шпаргалка Studex:"
        )
        await send_saved_summary(message, user.id, intro=intro)
        return

    if arg.lower() == "saved" and user:
        await send_saved_summary(message, user.id)
        return

    text = START_TEXT
    if user:
        saved_count = len(fetch_saved_enriched(user.id))
        if saved_count > 0:
            text += f"\n\nУ тебя уже сохранено позиций: {saved_count}. Нажми «📋 Моя шпаргалка и вузы» или /saved."
    if not WEBAPP_URL.startswith("https://"):
        text += "\n\n(Для кнопки Web App администратору нужно указать публичный HTTPS-адрес в WEBAPP_URL.)"
    await message.answer(text, reply_markup=build_start_keyboard())


@dp.message(Command("saved"))
async def on_saved_cmd(message: Message) -> None:
    if not message.from_user:
        return
    await send_saved_summary(message, message.from_user.id)


@dp.callback_query(F.data == "open_saved")
async def on_open_saved(callback: CallbackQuery) -> None:
    if callback.message:
        await send_saved_summary(callback.message, callback.from_user.id)
    await callback.answer()


@dp.callback_query(F.data == "back_to_saved")
async def on_back_to_saved(callback: CallbackQuery) -> None:
    chunks, kb = build_saved_summary_chunks(callback.from_user.id)
    if callback.message:
        if len(chunks) == 1:
            try:
                await callback.message.edit_text(chunks[0], reply_markup=kb)
            except Exception:
                await callback.message.answer(chunks[0], reply_markup=kb)
        else:
            try:
                await callback.message.delete()
            except Exception:
                pass
            for i, ch in enumerate(chunks):
                await callback.message.answer(ch, reply_markup=kb if i == len(chunks) - 1 else None)
    await callback.answer()


@dp.callback_query(F.data.startswith("info_saved:"))
async def on_info_saved(callback: CallbackQuery) -> None:
    parts = callback.data.split(":")
    try:
        row_id = int(parts[1])
        prio = int(parts[2]) if len(parts) > 2 else 1
    except (ValueError, IndexError):
        await callback.answer("Не удалось открыть карточку.", show_alert=True)
        return

    card = build_program_detail_card(callback.from_user.id, row_id, prio)
    if not card:
        await callback.answer("Эта позиция была удалена из шпаргалки.", show_alert=True)
        return

    text, kb = card
    if callback.message:
        try:
            await callback.message.edit_text(text, reply_markup=kb)
        except Exception:
            await callback.message.answer(text, reply_markup=kb)
    await callback.answer()


@dp.callback_query(F.data == "manage_saved")
async def on_manage_saved(callback: CallbackQuery) -> None:
    text, kb = render_manage_delete_view(callback.from_user.id)
    if callback.message:
        try:
            await callback.message.edit_text(text, reply_markup=kb)
        except Exception:
            await callback.message.answer(text, reply_markup=kb)
    await callback.answer()


@dp.callback_query(F.data.startswith("del_from_card:"))
async def on_delete_from_card(callback: CallbackQuery) -> None:
    try:
        row_id = int(callback.data.split(":", 1)[1])
    except ValueError:
        await callback.answer("Неверный ID.", show_alert=True)
        return

    with db_connect() as con:
        con.execute(
            "DELETE FROM user_saved_programs WHERE id = ? AND telegram_id = ?",
            (row_id, callback.from_user.id),
        )

    chunks, kb = build_saved_summary_chunks(callback.from_user.id)
    if callback.message:
        try:
            await callback.message.edit_text(chunks[-1], reply_markup=kb)
        except Exception:
            await callback.message.answer(chunks[-1], reply_markup=kb)
    await callback.answer("Позиция удалена из шпаргалки.")


@dp.callback_query(F.data.startswith("del_saved:"))
async def on_delete_saved(callback: CallbackQuery) -> None:
    try:
        row_id = int(callback.data.split(":", 1)[1])
    except ValueError:
        await callback.answer("Неверный ID.", show_alert=True)
        return

    with db_connect() as con:
        con.execute(
            "DELETE FROM user_saved_programs WHERE id = ? AND telegram_id = ?",
            (row_id, callback.from_user.id),
        )

    text, kb = render_manage_delete_view(callback.from_user.id)
    if callback.message:
        try:
            await callback.message.edit_text(text, reply_markup=kb)
        except Exception:
            await callback.message.answer(text, reply_markup=kb)
    await callback.answer("Удалено из списка.")


@dp.callback_query(F.data == "export_mmt")
async def on_export_mmt(callback: CallbackQuery) -> None:
    text = build_mmt_export_text(callback.from_user.id)
    if callback.message:
        await callback.message.answer(text)
    await callback.answer("Бланк ММТ готов!")


# ---------- Партнёрский канал: «Забрать лид в работу» ----------

@dp.callback_query(F.data.startswith("claim_lead:"))
async def on_claim_lead(callback: CallbackQuery) -> None:
    try:
        lead_id = int(callback.data.split(":", 1)[1])
    except ValueError:
        await callback.answer("Некорректный номер заявки.", show_alert=True)
        return

    user = callback.from_user
    agency_label = f"@{user.username}" if user.username else f"id{user.id}"

    with db_connect() as con:
        cur = con.execute(
            """
            UPDATE abroad_leads
               SET status = 'claimed',
                   claimed_by_id = ?,
                   claimed_by_username = ?,
                   claimed_at = datetime('now')
             WHERE id = ? AND status = 'new'
            """,
            (user.id, agency_label, lead_id),
        )
        won = cur.rowcount == 1
        row = con.execute(
            "SELECT claimed_by_username FROM abroad_leads WHERE id = ?",
            (lead_id,),
        ).fetchone()

    owner = (row["claimed_by_username"] if row and row["claimed_by_username"] else agency_label)
    claimed_kb = InlineKeyboardMarkup(inline_keyboard=[[
        InlineKeyboardButton(text=f"В работе у {owner}", callback_data="claimed_noop")
    ]])

    if callback.message:
        try:
            await callback.message.edit_reply_markup(reply_markup=claimed_kb)
        except Exception as e:
            logging.warning("Не удалось обновить кнопку лида #%s: %s", lead_id, e)

    if won:
        await callback.answer(f"Лид #{lead_id} закреплён за {owner}!", show_alert=False)
    else:
        await callback.answer(f"Заявку уже забрал партнёр {owner}.", show_alert=True)


@dp.callback_query(F.data == "claimed_noop")
async def on_claimed_noop(callback: CallbackQuery) -> None:
    await callback.answer("Эта заявка уже в работе.", show_alert=False)


# ---------- Запуск ----------

async def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    if not BOT_TOKEN:
        sys.exit("Ошибка: не задан BOT_TOKEN в .env")
    if not WEBAPP_URL.startswith("https://"):
        logging.warning(
            "WEBAPP_URL не задан или не начинается с https:// (%r). "
            "Кнопка Web App появится после указания HTTPS-ссылки в .env.",
            WEBAPP_URL,
        )

    bot = Bot(token=BOT_TOKEN)
    try:
        try:
            await bot.set_my_commands([
                BotCommand(command="start", description="Открыть Studex"),
                BotCommand(command="saved", description="Моя шпаргалка и вузы"),
            ])
            me = await bot.get_me()
            logging.info(
                "Бот запущен: @%s (id=%s), DB=%s, PARTNER_CHANNEL_ID=%s",
                me.username, me.id, DB_PATH, PARTNER_CHANNEL_ID or f"fallback ADMIN ({ADMIN_CHAT_ID})",
            )
        except Exception as e:
            logging.warning("Временная ошибка Telegram при старте (%s) — продолжаю запуск polling…", e)
        await dp.start_polling(bot)
    finally:
        await bot.session.close()


if __name__ == "__main__":
    asyncio.run(main())
