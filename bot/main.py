#!/usr/bin/env python3
"""
Studex — Telegram-бот на aiogram 3.
Компактная HTML-шпаргалка со слайдером, карточками вузов, контактами приёмной комиссии,
похожими программами (TF-IDF) и быстрым поиском по 808 специальностям ММТ и 10 000 вузов мира.
"""

from __future__ import annotations

import asyncio
import html
import json
import logging
import os
import re
import sqlite3
import sys
import time
from pathlib import Path

from aiogram import Bot, Dispatcher, F
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.filters import Command, CommandObject, CommandStart
from aiogram.types import (
    BotCommand,
    CallbackQuery,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    Message,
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

BOT_TOKEN = (
    os.getenv("BOT_TOKEN")
    or os.getenv("TG_BOT_TOKEN")
    or os.getenv("TELEGRAM_BOT_TOKEN")
    or ""
).strip()
BOT_USERNAME = (os.getenv("BOT_USERNAME") or "Stud3x_bot").lstrip("@").strip()
_RAW_WEBAPP_URL = (os.getenv("WEBAPP_URL") or "https://mystudex.top").strip()
WEBAPP_URL = (
    _RAW_WEBAPP_URL
    if _RAW_WEBAPP_URL.startswith(("https://", "http://")) and not any(ch.isspace() for ch in _RAW_WEBAPP_URL)
    else "https://mystudex.top"
)
ADMIN_CHAT_ID = (os.getenv("ADMIN_CHAT_ID") or "").strip()
PARTNER_CHANNEL_ID = (os.getenv("PARTNER_CHANNEL_ID") or "").strip()
DB_PATH = (ROOT / (os.getenv("DB_PATH") or "data/navigator.db")).resolve()

MMT_ML_PATH = ROOT / "public" / "data" / "mmt_ml.json"
WORLD_ML_PATH = ROOT / "public" / "data" / "world_ml.json"
CONTACTS_PATH = ROOT / "public" / "data" / "uni_contacts.json"
TUITION_2026_PATH = ROOT / "data" / "tuition_2026.json"

STUDY_FORM_LABELS = {
    "рӯзона": "Очно",
    "ғоибона": "Заочно",
    "фосилавӣ": "Дистанционно",
    "шабона": "Вечерняя",
}

LANG_LABELS = {
    "тоҷикӣ": "Таджикский",
    "русӣ": "Русский",
    "англисӣ": "Английский",
    "ӯзбекӣ": "Узбекский",
}

CITY_RU = {
    "Душанбе": "Душанбе",
    "Хуҷанд": "Худжанд",
    "Бохтар": "Бохтар",
    "Кӯлоб": "Куляб",
    "Хоруғ": "Хорог",
    "Данғара": "Дангара",
    "Панҷакент": "Пенджикент",
    "Истаравшан": "Истаравшан",
    "Конибодом": "Канибадам",
    "Исфара": "Исфара",
    "Бӯстон": "Бустон",
    "Турсунзода": "Турсунзаде",
    "Ҳисор": "Гиссар",
    "Ваҳдат": "Вахдат",
    "Рашт": "Рашт",
    "Норак": "Нурек",
    "Левакант": "Левакант",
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

QUERY_SYNONYMS: list[tuple[re.Pattern[str], list[str]]] = [
    (re.compile(r"программ|разработ|софт|айти|\bit\b|информ|компьют"), ["барномасоз", "информат", "компютер", "web"]),
    (re.compile(r"дизайн|архитект|график"), ["дизайн", "меъмор", "графика"]),
    (re.compile(r"эконом|финанс|банк|бухгалт|бизнес|менедж"), ["иқтисод", "молия", "бонк", "бизнес"]),
    (re.compile(r"медиц|врач|лечеб|стомат|фармац|биолог"), ["тибб", "табобат", "стоматолог", "фармасевт"]),
    (re.compile(r"прав|юрист|юриспр|дипломат|истор"), ["ҳуқуқ", "юрист", "таърих", "байналмилал"]),
    (re.compile(r"язык|филол|педаг|учител|перевод|англ|русск"), ["забон", "филолог", "омӯзгор", "тарҷум"]),
    (re.compile(r"тну"), ["миллии тоҷикистон"]),
    (re.compile(r"тт[уи]"), ["техникии тоҷикистон"]),
    (re.compile(r"тгму"), ["тиббии тоҷикистон"]),
    (re.compile(r"ртсу"), ["славянии"]),
    (re.compile(r"тгупбп"), ["ҳуқуқ, бизнес ва сиёсат"]),
]

# ---------- Загрузка обогащённых JSON-баз ----------

def _load_json(path: Path, default):
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


MMT_LIST: list[dict] = _load_json(MMT_ML_PATH, [])
MMT_BY_ID: dict[int, dict] = {int(r["combo_id"]): r for r in MMT_LIST if "combo_id" in r}
MMT_BY_UNI: dict[str, list[dict]] = {}
for _rec in MMT_LIST:
    MMT_BY_UNI.setdefault(_rec.get("university", ""), []).append(_rec)

WORLD_LIST: list[dict] = _load_json(WORLD_ML_PATH, [])
WORLD_BY_ID: dict[str, dict] = {str(r["openalex_id"]): r for r in WORLD_LIST if r.get("openalex_id")}

CONTACTS_LIST: list[dict] = _load_json(CONTACTS_PATH, [])
TUITION_2026: dict = _load_json(TUITION_2026_PATH, {})
TJ_UNI_WEBSITES: dict[str, str] = TUITION_2026.get("tj_websites", {})

# Кэш результатов быстрого поиска в чате: user_id -> list[dict]
LAST_SEARCH_CACHE: dict[int, list[dict]] = {}

dp = Dispatcher()


# ---------- Утилиты форматирования и экранирования ----------

def escape_html(value: object) -> str:
    """Экранирует <, >, & и кавычки для безопасного Telegram parse_mode=HTML."""
    if value is None:
        return ""
    text = str(value).strip()
    if text.lower() in ("nan", "none", "null", "undefined"):
        return ""
    return html.escape(text, quote=True)


def fmt_int(n: int | float) -> str:
    return f"{int(round(n)):,}".replace(",", " ")


def city_ru(raw: str | None) -> str:
    if not raw:
        return ""
    s = str(raw).strip()
    return CITY_RU.get(s, s)


def short_uni_label(uni: str) -> str:
    low = uni.lower()
    for needle, abbr in TJ_UNI_SHORT:
        if needle.lower() in low:
            return abbr
    words = uni.split()
    return " ".join(words[:3])[:26] if words else uni[:26]


def format_study_form(raw: str | None) -> str:
    if not raw:
        return "Очно"
    return STUDY_FORM_LABELS.get(raw.strip(), raw.strip())


def format_lang(raw: str | None) -> str:
    if not raw:
        return "уточняется"
    parts = [LANG_LABELS.get(p.strip(), p.strip()) for p in str(raw).split(",") if p.strip()]
    return ", ".join(parts) if parts else "уточняется"


def _norm_tokens(text: str) -> set[str]:
    cleaned = re.sub(r"[^a-zа-яёҷқҳғӯӣ0-9]+", " ", text.lower()).strip()
    return {w for w in cleaned.split() if len(w) > 2}


_CONTACTS_INDEX: list[tuple[str, set[str], dict]] = [
    (c.get("name", "").lower(), _norm_tokens(c.get("name", "")), c)
    for c in CONTACTS_LIST
    if c.get("name")
]


def find_uni_contact(uni_name: str) -> dict | None:
    """Сопоставляет название вуза с листом Контакты_вузов без NaN/undefined."""
    if not uni_name or not _CONTACTS_INDEX:
        return None
    low = uni_name.strip().lower()
    for cname, _, rec in _CONTACTS_INDEX:
        if cname == low or low in cname or cname in low:
            return rec
    u_tokens = _norm_tokens(uni_name)
    if not u_tokens:
        return None
    best_score = 0.0
    best_rec = None
    for _, c_tokens, rec in _CONTACTS_INDEX:
        if not c_tokens:
            continue
        inter = len(u_tokens & c_tokens)
        union = len(u_tokens | c_tokens)
        score = inter / union if union else 0.0
        if score > best_score:
            best_score = score
            best_rec = rec
    return best_rec if best_score >= 0.45 else None


# ---------- Работа с SQLite (общая БД с server.js) ----------

def db_connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    return con


def ensure_bot_tables() -> None:
    with db_connect() as con:
        con.execute(
            """
            CREATE TABLE IF NOT EXISTS user_saved_programs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                telegram_id INTEGER NOT NULL,
                username TEXT NOT NULL DEFAULT '',
                item_type TEXT NOT NULL,
                item_id TEXT NOT NULL,
                title TEXT NOT NULL,
                institution TEXT NOT NULL,
                price_info TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                UNIQUE (telegram_id, item_type, item_id)
            )
            """
        )
        con.execute(
            """
            CREATE TABLE IF NOT EXISTS shpar_drafts (
                token TEXT PRIMARY KEY,
                items_json TEXT NOT NULL DEFAULT '[]',
                ntc_items_json TEXT NOT NULL DEFAULT '[]',
                world_items_json TEXT NOT NULL DEFAULT '[]',
                utm_json TEXT NOT NULL DEFAULT '{}',
                claimed_by_telegram_id INTEGER,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            )
            """
        )
        for col_sql in (
            "ALTER TABLE shpar_drafts ADD COLUMN ntc_items_json TEXT NOT NULL DEFAULT '[]'",
            "ALTER TABLE shpar_drafts ADD COLUMN world_items_json TEXT NOT NULL DEFAULT '[]'",
            "ALTER TABLE shpar_drafts ADD COLUMN utm_json TEXT NOT NULL DEFAULT '{}'",
        ):
            try:
                con.execute(col_sql)
            except sqlite3.OperationalError:
                pass
        con.execute(
            """
            CREATE TABLE IF NOT EXISTS bot_start_attributions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                dedup_key TEXT NOT NULL UNIQUE,
                telegram_id INTEGER,
                payload_type TEXT NOT NULL,
                token TEXT NOT NULL DEFAULT '',
                utm_source TEXT NOT NULL DEFAULT '',
                utm_medium TEXT NOT NULL DEFAULT '',
                utm_campaign TEXT NOT NULL DEFAULT '',
                utm_content TEXT NOT NULL DEFAULT '',
                ts INTEGER NOT NULL
            )
            """
        )
        con.execute(
            "CREATE INDEX IF NOT EXISTS idx_bot_start_attributions_ts ON bot_start_attributions(ts)"
        )
        con.execute(
            """
            CREATE TABLE IF NOT EXISTS analytics_actions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                kind TEXT NOT NULL DEFAULT '',
                ts INTEGER NOT NULL
            )
            """
        )


def parse_utm_start_payload(arg: str) -> dict[str, str]:
    raw = str(arg or "").strip()
    if not raw.startswith("u_"):
        return {}
    body = re.sub(r"[^A-Za-z0-9_-]", "", raw[2:])[:62]
    if not body:
        return {}
    parts = body.split("_", 1)
    source = parts[0][:40]
    content = parts[1][:48] if len(parts) > 1 else ""
    out: dict[str, str] = {}
    if source:
        out["utm_source"] = source
    if content:
        out["utm_content"] = content
    return out


def record_bot_start_attribution(
    telegram_id: int | None,
    arg: str,
    draft_utm: dict | None = None,
    con: sqlite3.Connection | None = None,
) -> bool:
    raw = str(arg or "").strip()[:64]
    if not raw:
        return False

    payload_type = ""
    dedup_key = ""
    utm: dict[str, str] = {}

    if raw.startswith("s_"):
        payload_type = "draft"
        dedup_key = f"draft:{raw}"
        if isinstance(draft_utm, dict):
            for k in ("utm_source", "utm_medium", "utm_campaign", "utm_content"):
                v = str(draft_utm.get(k) or "").strip()[:80]
                if v:
                    utm[k] = v
    elif raw.startswith("u_"):
        payload_type = "utm"
        dedup_key = f"utm:{telegram_id or 0}:{raw}"
        utm = parse_utm_start_payload(raw)
        if not utm.get("utm_source"):
            return False
    else:
        return False

    ts_ms = int(time.time() * 1000)
    action_kind = f"bot_start:{utm.get('utm_source') or 'direct'}"[:32]

    def _write(conn: sqlite3.Connection) -> bool:
        cur = conn.execute(
            """
            INSERT OR IGNORE INTO bot_start_attributions
                (dedup_key, telegram_id, payload_type, token, utm_source, utm_medium, utm_campaign, utm_content, ts)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                dedup_key,
                telegram_id,
                payload_type,
                raw,
                utm.get("utm_source", ""),
                utm.get("utm_medium", ""),
                utm.get("utm_campaign", ""),
                utm.get("utm_content", ""),
                ts_ms,
            ),
        )
        if cur.rowcount and cur.rowcount > 0:
            conn.execute(
                "INSERT INTO analytics_actions (kind, ts) VALUES (?, ?)",
                (action_kind, ts_ms),
            )
            logging.info(
                "[BotStartAttr] type=%s token=%s source=%s content=%s tg_id=%s",
                payload_type,
                raw,
                utm.get("utm_source", ""),
                utm.get("utm_content", ""),
                telegram_id,
            )
            return True
        return False

    if con is not None:
        return _write(con)
    if not DB_PATH.exists():
        return False
    ensure_bot_tables()
    with db_connect() as conn:
        return _write(conn)


def fetch_saved(telegram_id: int) -> list[dict]:
    if not DB_PATH.exists():
        return []
    with db_connect() as con:
        rows = con.execute(
            """
            SELECT id, item_type, item_id, title, institution, price_info
              FROM user_saved_programs
             WHERE telegram_id = ?
             ORDER BY CASE item_type WHEN 'mmt' THEN 0 ELSE 1 END, id ASC
            """,
            (telegram_id,),
        ).fetchall()
        return [dict(r) for r in rows]


def is_item_saved(telegram_id: int, item_type: str, item_id: str) -> bool:
    if not DB_PATH.exists():
        return False
    with db_connect() as con:
        row = con.execute(
            "SELECT 1 FROM user_saved_programs WHERE telegram_id = ? AND item_type = ? AND item_id = ?",
            (telegram_id, item_type, str(item_id)),
        ).fetchone()
        return row is not None


def save_mmt_program(telegram_id: int, username: str, combo_id: int) -> tuple[bool, str]:
    rec = MMT_BY_ID.get(combo_id)
    if not rec:
        return False, "Программа не найдена в базе."
    saved = fetch_saved(telegram_id)
    mmt_saved = [x for x in saved if x["item_type"] == "mmt"]
    if any(str(x["item_id"]) == str(combo_id) for x in mmt_saved):
        return True, "Уже в шпаргалке."
    if len(mmt_saved) >= 12:
        return False, "В шпаргалке ММТ уже 12 программ (максимум)."
    price_info = "Бюджет" if rec.get("tuition_type") == "budget" else f"{fmt_int(rec.get('price_tjs', 0))} сомони/год"
    with db_connect() as con:
        con.execute(
            """
            INSERT INTO user_saved_programs (telegram_id, username, item_type, item_id, title, institution, price_info)
            VALUES (?, ?, 'mmt', ?, ?, ?, ?)
            ON CONFLICT (telegram_id, item_type, item_id) DO UPDATE SET
                title = excluded.title,
                institution = excluded.institution,
                price_info = excluded.price_info
            """,
            (telegram_id, username, str(combo_id), rec["specialty"][:200], rec["university"][:250], price_info[:120]),
        )
    return True, "Добавлено в шпаргалку."


def save_world_uni(telegram_id: int, username: str, openalex_id: str) -> tuple[bool, str]:
    rec = WORLD_BY_ID.get(openalex_id)
    if not rec:
        return False, "Вуз не найден в базе."
    loc = ", ".join(p for p in (rec.get("country"), rec.get("city")) if p)
    tier_info = f"{rec.get('ml_tier', '')} · {rec.get('ml_tier_label', '')}".strip(" ·")
    with db_connect() as con:
        con.execute(
            """
            INSERT INTO user_saved_programs (telegram_id, username, item_type, item_id, title, institution, price_info)
            VALUES (?, ?, 'abroad', ?, ?, ?, ?)
            ON CONFLICT (telegram_id, item_type, item_id) DO UPDATE SET
                title = excluded.title,
                institution = excluded.institution,
                price_info = excluded.price_info
            """,
            (telegram_id, username, openalex_id, rec["name"][:200], loc[:250] or "World", tier_info[:120]),
        )
    return True, "Вуз добавлен в шпаргалку."


def delete_saved_row(telegram_id: int, row_id: int) -> None:
    if not DB_PATH.exists():
        return
    with db_connect() as con:
        con.execute(
            "DELETE FROM user_saved_programs WHERE id = ? AND telegram_id = ?",
            (row_id, telegram_id),
        )


def claim_draft(token: str, telegram_id: int, username: str) -> tuple[str, list[dict]]:
    if not DB_PATH.exists():
        return "not_found", []
    ensure_bot_tables()
    with db_connect() as con:
        draft = con.execute(
            "SELECT token, items_json, ntc_items_json, world_items_json, utm_json, claimed_by_telegram_id FROM shpar_drafts WHERE token = ?",
            (token,),
        ).fetchone()
        if not draft:
            return "not_found", []
        owner = draft["claimed_by_telegram_id"]
        if owner is not None and owner != telegram_id:
            return "already_other", []
        items: list[dict] = []
        try:
            items = json.loads(draft["items_json"] or "[]")
        except json.JSONDecodeError:
            items = []
        if not items:
            try:
                ntc_list = json.loads(draft["ntc_items_json"] or "[]")
                world_list = json.loads(draft["world_items_json"] or "[]")
                items = [
                    *({**x, "item_type": "mmt"} for x in ntc_list),
                    *({**x, "item_type": "abroad"} for x in world_list),
                ]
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
            draft_utm: dict = {}
            try:
                draft_utm = json.loads(draft["utm_json"] or "{}")
            except (json.JSONDecodeError, KeyError, TypeError):
                draft_utm = {}
            try:
                record_bot_start_attribution(telegram_id, token, draft_utm, con=con)
            except Exception:
                pass
            return "ok", items
        return "already_mine", items


def format_claimed_draft_chunks(items: list[dict]) -> list[str]:
    ntc_items = [x for x in items if x.get("item_type") != "abroad"][:12]
    world_items = [x for x in items if x.get("item_type") == "abroad"]
    lines: list[str] = ["<b>Шпаргалка сохранена в Telegram</b>", ""]
    if ntc_items:
        lines.append(f"<b>Таджикистан (НТЦ · {len(ntc_items)}/12):</b>")
        for idx, it in enumerate(ntc_items, 1):
            zone = "Мечта" if idx <= 3 else ("Оптимум" if idx <= 9 else "Запас")
            title = html.escape(str(it.get("title") or ""))
            inst = html.escape(str(it.get("institution") or ""))
            price = html.escape(str(it.get("price_info") or ""))
            meta = f" · {price}" if price else ""
            lines.append(f"{idx}. [{zone}] <b>{title}</b> ({inst}{meta})")
        lines.append("")
    if world_items:
        lines.append(f"<b>Мировые вузы ({len(world_items)}):</b>")
        for idx, it in enumerate(world_items, 1):
            title = html.escape(str(it.get("title") or ""))
            inst = html.escape(str(it.get("institution") or ""))
            price = html.escape(str(it.get("price_info") or ""))
            meta = f" · {price}" if price else ""
            lines.append(f"{idx}. <b>{title}</b> ({inst}{meta})")

    chunks: list[str] = []
    buf = ""
    for line in lines:
        candidate = f"{buf}\n{line}" if buf else line
        if len(candidate) > 3900:
            if buf:
                chunks.append(buf)
            buf = line
        else:
            buf = candidate
    if buf:
        chunks.append(buf)
    return chunks or ["<b>Шпаргалка сохранена в Telegram</b>"]


# ---------- ШАГ 1: ШАБЛОНЫ СООБЩЕНИЙ (HTML, <= 12 строк, без эмодзи) ----------

def build_start_view(telegram_id: int | None) -> tuple[str, InlineKeyboardMarkup]:
    saved_n = len(fetch_saved(telegram_id)) if telegram_id else 0
    text = (
        "<b>STUDEX · Шпаргалка абитуриента</b>\n\n"
        "Сохраняйте специальности на сайте или ищите их прямо здесь. "
        "Я покажу шансы поступления, контакты приёмной комиссии и похожие варианты.\n\n"
        "<blockquote>Выберите действие ниже или отправьте название специальности / вуза:</blockquote>"
    )
    rows: list[list[InlineKeyboardButton]] = [
        [InlineKeyboardButton(text=f"Моя шпаргалка ({saved_n}/12)", callback_data="shpar:0")],
        [
            InlineKeyboardButton(text="Поиск по базе (808 ММТ)", callback_data="prompt_search:mmt"),
            InlineKeyboardButton(text="Зарубежные вузы (10k)", callback_data="world_top:0"),
        ],
    ]
    if WEBAPP_URL.startswith(("https://", "http://")):
        rows.append([InlineKeyboardButton(text="Открыть веб-версию Studex ↗", url=WEBAPP_URL)])
    return text, InlineKeyboardMarkup(inline_keyboard=rows)


def render_mmt_card_text(rec: dict, prefix_tag: str = "") -> str:
    spec = escape_html(rec.get("specialty", "Специальность"))
    code = escape_html(rec.get("code", ""))
    cluster = escape_html(rec.get("cluster", 1))
    level = escape_html(rec.get("level", "ВУЗ"))
    uni = rec.get("university", "")
    short_u = escape_html(short_uni_label(uni))
    city = escape_html(city_ru(rec.get("city")))
    uni_loc = f"{short_u} (г. {city})" if city else short_u

    is_budget = rec.get("tuition_type") == "budget"
    if is_budget:
        pay_str = "Бюджет · 0 сомони/год"
    else:
        price = rec.get("price_tjs")
        pay_str = f"Договор · {fmt_int(price)} сомони/год" if price else "Договор · уточняется"

    seats = rec.get("vacant_seats")
    seats_txt = f"{fmt_int(seats)} мест" if seats is not None else "по квоте"
    lang_txt = escape_html(format_lang(rec.get("language")))
    form_txt = escape_html(format_study_form(rec.get("study_form")))

    verdict = escape_html(rec.get("ml_verdict", "Средний конкурс"))
    chance = rec.get("chance_score")
    chance_txt = f"{verdict} ({chance}%)" if chance is not None else verdict

    header = f"<b>{escape_html(prefix_tag)} {spec}</b>" if prefix_tag else f"<b>{spec}</b>"
    lines = [
        header,
        f"Код: <code>{code}</code> · Кластер {cluster} · {level}",
        "",
        f"▪ <b>Вуз:</b> {uni_loc}",
        f"▪ <b>Оплата:</b> {escape_html(pay_str)}",
        f"▪ <b>Места и язык:</b> {seats_txt} · {lang_txt} · {form_txt}",
        f"▪ <b>Оценка конкурса:</b> {chance_txt}",
    ]

    contact = find_uni_contact(uni)
    if contact:
        c_parts = []
        addr = escape_html(contact.get("address"))
        phone = escape_html(contact.get("phone"))
        if addr:
            c_parts.append(f"Адрес: {addr}")
        if phone:
            c_parts.append(f"Тел.: {phone}")
        if c_parts:
            lines.append("")
            lines.append(f"<blockquote>{' · '.join(c_parts)}</blockquote>")

    return "\n".join(lines)


def render_world_card_text(rec: dict, prefix_tag: str = "") -> str:
    name = escape_html(rec.get("name", "University"))
    country = escape_html(rec.get("country"))
    city = escape_html(rec.get("city"))
    loc = ", ".join(p for p in (country, city) if p) or "Мир"
    tier = escape_html(rec.get("ml_tier", "Tier 3"))
    tier_label = escape_html(rec.get("ml_tier_label", ""))
    tier_full = f"{tier} ({tier_label})" if tier_label else tier

    works = fmt_int(rec.get("research_works_count", 0))
    cited = fmt_int(rec.get("cited_by_count", 0))
    cpw = rec.get("citations_per_work", 0)

    if rec.get("ml_tier") == "Tier 1":
        entry_hint = "GPA 3.7+ · IELTS 7.0+ (доступны полные гранты / Need-Blind)"
    elif rec.get("ml_tier") == "Tier 2":
        entry_hint = "GPA 3.2+ · IELTS 6.0+ (стипендии и скидки по GPA)"
    else:
        entry_hint = "GPA 2.5+ · IELTS 5.5+ или программа Foundation"

    header = f"<b>{escape_html(prefix_tag)} {name}</b>" if prefix_tag else f"<b>{name}</b>"
    return "\n".join([
        header,
        f"{loc} · <b>{tier_full}</b>",
        "",
        f"▪ <b>Научных работ:</b> {works}",
        f"▪ <b>Цитирований:</b> {cited} ({cpw} на работу)",
        f"▪ <b>Ориентир входа:</b> {entry_hint}",
    ])


def build_saved_slider_view(telegram_id: int, idx: int = 0) -> tuple[str, InlineKeyboardMarkup]:
    items = fetch_saved(telegram_id)
    if not items:
        text = (
            "<b>STUDEX · Шпаргалка пуста (0/12)</b>\n\n"
            "Отправьте в чат название специальности или вуза, либо сохраните программы на сайте."
        )
        rows = [
            [
                InlineKeyboardButton(text="Поиск по базе (808 ММТ)", callback_data="prompt_search:mmt"),
                InlineKeyboardButton(text="Зарубежные вузы (10k)", callback_data="world_top:0"),
            ],
            [InlineKeyboardButton(text="← Главная", callback_data="go_start")],
        ]
        return text, InlineKeyboardMarkup(inline_keyboard=rows)

    total = len(items)
    idx = idx % total
    prev_idx = (idx - 1) % total
    next_idx = (idx + 1) % total
    item = items[idx]
    prefix = f"[{idx + 1} / {total}]"

    if item["item_type"] == "mmt":
        try:
            combo_id = int(item["item_id"])
        except ValueError:
            combo_id = -1
        rec = MMT_BY_ID.get(combo_id)
        if rec:
            text = render_mmt_card_text(rec, prefix_tag=prefix)
        else:
            text = (
                f"<b>{escape_html(prefix)} {escape_html(item['title'])}</b>\n"
                f"▪ <b>Вуз:</b> {escape_html(item['institution'])}\n"
                f"▪ <b>Оплата:</b> {escape_html(item.get('price_info') or 'уточняется')}"
            )
        kb_rows = [
            [
                InlineKeyboardButton(text="←", callback_data=f"shpar:{prev_idx}"),
                InlineKeyboardButton(text=f"{idx + 1} / {total}", callback_data="noop"),
                InlineKeyboardButton(text="→", callback_data=f"shpar:{next_idx}"),
            ],
            [
                InlineKeyboardButton(text="Подробнее о вузе", callback_data=f"uni_detail:{combo_id}:s:{idx}"),
                InlineKeyboardButton(text="Похожие (3)", callback_data=f"sim:{combo_id}:s:{idx}"),
            ],
            [
                InlineKeyboardButton(text="Удалить из списка", callback_data=f"del_idx:{item['id']}:{idx}"),
                InlineKeyboardButton(text="Сводка таблицей", callback_data="shpar_table"),
            ],
        ]
        return text, InlineKeyboardMarkup(inline_keyboard=kb_rows)

    # Зарубежный вуз в шпаргалке
    rec = WORLD_BY_ID.get(str(item["item_id"]))
    if rec:
        text = render_world_card_text(rec, prefix_tag=prefix)
        url = rec.get("official_url")
    else:
        text = (
            f"<b>{escape_html(prefix)} {escape_html(item['title'])}</b>\n"
            f"▪ <b>Локация:</b> {escape_html(item['institution'])}"
        )
        url = None

    kb_rows = [
        [
            InlineKeyboardButton(text="←", callback_data=f"shpar:{prev_idx}"),
            InlineKeyboardButton(text=f"{idx + 1} / {total}", callback_data="noop"),
            InlineKeyboardButton(text="→", callback_data=f"shpar:{next_idx}"),
        ],
    ]
    if url:
        kb_rows.append([InlineKeyboardButton(text="Официальный сайт ↗", url=url)])
    kb_rows.append([
        InlineKeyboardButton(text="Удалить из списка", callback_data=f"del_idx:{item['id']}:{idx}"),
        InlineKeyboardButton(text="Сводка таблицей", callback_data="shpar_table"),
    ])
    return text, InlineKeyboardMarkup(inline_keyboard=kb_rows)


def build_uni_detail_view(combo_id: int, back_cb: str) -> tuple[str, InlineKeyboardMarkup]:
    rec = MMT_BY_ID.get(combo_id)
    if not rec:
        return "<b>Вуз не найден.</b>", InlineKeyboardMarkup(
            inline_keyboard=[[InlineKeyboardButton(text="← Назад", callback_data=back_cb)]]
        )

    uni = rec.get("university", "")
    uni_progs = MMT_BY_UNI.get(uni, [rec])
    total_progs = len(uni_progs)
    budget_progs = sum(1 for p in uni_progs if p.get("tuition_type") == "budget")
    prices = [p["price_tjs"] for p in uni_progs if p.get("tuition_type") != "budget" and p.get("price_tjs")]
    if prices:
        lo, hi = min(prices), max(prices)
        price_range = f"{fmt_int(lo)} сомони/год" if lo == hi else f"от {fmt_int(lo)} до {fmt_int(hi)} сомони/год"
    else:
        price_range = "только бюджет / уточняется"

    contact = find_uni_contact(uni)
    region = escape_html((contact or {}).get("region") or city_ru(rec.get("city")) or "Таджикистан")
    address = escape_html((contact or {}).get("address"))
    phone = escape_html((contact or {}).get("phone"))

    lines = [
        f"<b>{escape_html(uni)}</b>",
        f"Регион: {region}",
        "",
        f"▪ <b>Программ в базе ММТ:</b> {total_progs} (бюджетных: {budget_progs})",
        f"▪ <b>Контракт в вузе:</b> {price_range}",
    ]
    c_lines = []
    if address:
        c_lines.append(f"Адрес: {address}")
    if phone:
        c_lines.append(f"Приёмная комиссия: {phone}")
    if c_lines:
        lines.append("")
        lines.append(f"<blockquote>{' · '.join(c_lines)}</blockquote>")

    kb_rows: list[list[InlineKeyboardButton]] = []
    site = TJ_UNI_WEBSITES.get(uni)
    if site:
        kb_rows.append([InlineKeyboardButton(text="Официальный сайт ↗", url=site)])
    kb_rows.append([InlineKeyboardButton(text="← Назад к карточке", callback_data=back_cb)])
    return "\n".join(lines), InlineKeyboardMarkup(inline_keyboard=kb_rows)


def build_similar_view(combo_id: int, back_cb: str, return_mode: str, return_idx: int) -> tuple[str, InlineKeyboardMarkup]:
    rec = MMT_BY_ID.get(combo_id)
    sims = (rec or {}).get("similar_programs") or []
    if not sims:
        return (
            "<b>Похожие программы не найдены.</b>",
            InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="← Назад", callback_data=back_cb)]]),
        )

    lines = [f"<b>Похожие программы ({len(sims)})</b>", f"Для: {escape_html(rec.get('specialty', ''))}", ""]
    add_row: list[InlineKeyboardButton] = []
    for i, s in enumerate(sims[:3], start=1):
        spec = escape_html(s.get("specialty", ""))
        short_u = escape_html(short_uni_label(s.get("university", "")))
        city = escape_html(city_ru(s.get("city")))
        price = "Бюджет" if s.get("tuition_type") == "budget" else (f"{fmt_int(s['price_tjs'])} сом." if s.get("price_tjs") else "Договор")
        sim_pct = s.get("similarity_pct", 0)
        lines.append(f"<b>{i}. {spec}</b> ({sim_pct}%)")
        lines.append(f"▪ {short_u} · {city} · {price}")
        add_row.append(
            InlineKeyboardButton(text=f"+ Добавить №{i}", callback_data=f"add_mmt:{s['combo_id']}:{return_mode}:{return_idx}")
        )

    kb_rows = [add_row, [InlineKeyboardButton(text="← Назад", callback_data=back_cb)]]
    return "\n".join(lines), InlineKeyboardMarkup(inline_keyboard=kb_rows)


def build_table_summary_view(telegram_id: int) -> tuple[str, InlineKeyboardMarkup]:
    items = fetch_saved(telegram_id)
    if not items:
        return build_saved_slider_view(telegram_id, 0)
    lines = [f"<b>Сводка шпаргалки ({len(items)}/12)</b>", ""]
    for i, it in enumerate(items[:12], start=1):
        if it["item_type"] == "mmt":
            rec = MMT_BY_ID.get(int(it["item_id"])) if str(it["item_id"]).isdigit() else None
            code = escape_html(rec["code"]) if rec else escape_html(it["item_id"])
            short_u = escape_html(short_uni_label(rec["university"] if rec else it["institution"]))
            spec = escape_html((rec["specialty"] if rec else it["title"])[:32])
            lines.append(f"{i:02d}. <code>{code}</code> · {spec} — {short_u}")
        else:
            name = escape_html(it["title"][:36])
            lines.append(f"{i:02d}. {name} — {escape_html(it['institution'][:20])}")

    kb = InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="← Назад к слайдеру", callback_data="shpar:0")],
        [InlineKeyboardButton(text="Главная", callback_data="go_start")],
    ])
    return "\n".join(lines), kb


def build_world_browse_view(telegram_id: int, idx: int = 0) -> tuple[str, InlineKeyboardMarkup]:
    if not WORLD_LIST:
        return "<b>База зарубежных вузов не загружена.</b>", InlineKeyboardMarkup(
            inline_keyboard=[[InlineKeyboardButton(text="← Главная", callback_data="go_start")]]
        )
    total = min(len(WORLD_LIST), 500)
    idx = idx % total
    prev_idx = (idx - 1) % total
    next_idx = (idx + 1) % total
    rec = WORLD_LIST[idx]
    text = render_world_card_text(rec, prefix_tag=f"[Топ {idx + 1}]")
    saved = is_item_saved(telegram_id, "abroad", rec["openalex_id"])
    rows: list[list[InlineKeyboardButton]] = [
        [
            InlineKeyboardButton(text="←", callback_data=f"world_top:{prev_idx}"),
            InlineKeyboardButton(text=f"{idx + 1} / {total}", callback_data="noop"),
            InlineKeyboardButton(text="→", callback_data=f"world_top:{next_idx}"),
        ],
    ]
    act_row: list[InlineKeyboardButton] = []
    if rec.get("official_url"):
        act_row.append(InlineKeyboardButton(text="Официальный сайт ↗", url=rec["official_url"]))
    act_row.append(
        InlineKeyboardButton(
            text="В шпаргалке" if saved else "+ В шпаргалку",
            callback_data=f"add_world:{rec['openalex_id']}:w:{idx}",
        )
    )
    rows.append(act_row)
    rows.append([InlineKeyboardButton(text="← Главная", callback_data="go_start")])
    return text, InlineKeyboardMarkup(inline_keyboard=rows)


# ---------- Быстрый поиск по тексту в чате (Топ-5) ----------

def search_catalog(query: str) -> list[dict]:
    q = query.strip().lower()
    if len(q) < 2:
        return []

    expanded_terms = [t for t in re.split(r"\s+", q) if t]
    for rx, syns in QUERY_SYNONYMS:
        if rx.search(q):
            expanded_terms.extend(syns)

    results: list[tuple[float, dict]] = []

    for r in MMT_LIST:
        short_u = short_uni_label(r.get("university", ""))
        hay = f"{r.get('specialty', '')} {r.get('university', '')} {short_u} {r.get('city', '')} {city_ru(r.get('city'))} {r.get('code', '')}".lower()
        score = 0.0
        if q in hay:
            score = 100.0
        else:
            hits = sum(1 for t in expanded_terms if len(t) >= 2 and t in hay)
            if hits > 0:
                score = 40.0 + hits * 15.0
        if score > 0:
            score += float(r.get("chance_score", 50)) * 0.2
            results.append((score, {"kind": "mmt", "id": r["combo_id"], "rec": r}))

    for w in WORLD_LIST:
        hay = f"{w.get('name', '')} {w.get('country', '')} {w.get('city', '')}".lower()
        if q in hay:
            cited_bonus = min(30.0, float(w.get("cited_by_count", 0)) / 1_000_000.0)
            results.append((85.0 + cited_bonus, {"kind": "world", "id": w["openalex_id"], "rec": w}))

    results.sort(key=lambda x: x[0], reverse=True)
    return [item for _, item in results[:5]]


def build_search_results_view(query: str, hits: list[dict]) -> tuple[str, InlineKeyboardMarkup]:
    if not hits:
        text = (
            f"<b>Поиск: {escape_html(query)}</b>\n\n"
            "Совпадений не найдено. Попробуйте другой запрос (например: <code>ТНУ</code>, <code>программирование</code>, <code>медицина</code>, <code>Harvard</code>)."
        )
        return text, InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="← Главная", callback_data="go_start")]])

    lines = [f"<b>Результаты по запросу: {escape_html(query)}</b>", ""]
    num_btns: list[InlineKeyboardButton] = []
    for i, h in enumerate(hits, start=1):
        rec = h["rec"]
        if h["kind"] == "mmt":
            spec = escape_html(rec.get("specialty", "")[:42])
            short_u = escape_html(short_uni_label(rec.get("university", "")))
            price = "Бюджет" if rec.get("tuition_type") == "budget" else f"{fmt_int(rec.get('price_tjs', 0))} сом."
            lines.append(f"<b>{i}.</b> {spec} — {short_u} ({price})")
        else:
            name = escape_html(rec.get("name", "")[:42])
            country = escape_html(rec.get("country", ""))
            tier = escape_html(rec.get("ml_tier", ""))
            lines.append(f"<b>{i}.</b> {name} — {country} ({tier})")
        num_btns.append(InlineKeyboardButton(text=str(i), callback_data=f"pick_search:{i - 1}"))

    lines.append("")
    lines.append("<blockquote>Нажмите номер ниже, чтобы открыть карточку:</blockquote>")
    kb = InlineKeyboardMarkup(inline_keyboard=[
        num_btns,
        [InlineKeyboardButton(text="← Главная", callback_data="go_start")],
    ])
    return "\n".join(lines), kb


def build_search_card_view(telegram_id: int, item: dict, pos: int) -> tuple[str, InlineKeyboardMarkup]:
    rec = item["rec"]
    if item["kind"] == "mmt":
        combo_id = int(rec["combo_id"])
        text = render_mmt_card_text(rec)
        saved = is_item_saved(telegram_id, "mmt", str(combo_id))
        kb = InlineKeyboardMarkup(inline_keyboard=[
            [
                InlineKeyboardButton(text="Подробнее о вузе", callback_data=f"uni_detail:{combo_id}:q:{pos}"),
                InlineKeyboardButton(text="Похожие (3)", callback_data=f"sim:{combo_id}:q:{pos}"),
            ],
            [
                InlineKeyboardButton(
                    text="Уже в шпаргалке" if saved else "+ В шпаргалку",
                    callback_data=f"add_mmt:{combo_id}:q:{pos}",
                ),
                InlineKeyboardButton(text="← К результатам", callback_data="back_search"),
            ],
        ])
        return text, kb

    oid = str(rec["openalex_id"])
    text = render_world_card_text(rec)
    saved = is_item_saved(telegram_id, "abroad", oid)
    rows: list[list[InlineKeyboardButton]] = []
    act: list[InlineKeyboardButton] = []
    if rec.get("official_url"):
        act.append(InlineKeyboardButton(text="Официальный сайт ↗", url=rec["official_url"]))
    act.append(
        InlineKeyboardButton(
            text="Уже в шпаргалке" if saved else "+ В шпаргалку",
            callback_data=f"add_world:{oid}:q:{pos}",
        )
    )
    rows.append(act)
    rows.append([InlineKeyboardButton(text="← К результатам", callback_data="back_search")])
    return text, InlineKeyboardMarkup(inline_keyboard=rows)


# ---------- Безопасное редактирование сообщений ----------

async def safe_edit(callback: CallbackQuery, text: str, kb: InlineKeyboardMarkup) -> None:
    if not callback.message:
        return
    try:
        await callback.message.edit_text(text, reply_markup=kb, disable_web_page_preview=True)
    except Exception:
        await callback.message.answer(text, reply_markup=kb, disable_web_page_preview=True)


def build_direct_mmt_card_view(telegram_id: int | None, combo_id: int) -> tuple[str, InlineKeyboardMarkup] | None:
    rec = MMT_BY_ID.get(combo_id)
    if not rec:
        return None
    text = render_mmt_card_text(rec)
    saved = is_item_saved(telegram_id, "mmt", str(combo_id)) if telegram_id else False
    kb = InlineKeyboardMarkup(inline_keyboard=[
        [
            InlineKeyboardButton(text="Подробнее о вузе", callback_data=f"uni_detail:{combo_id}:d:{combo_id}"),
            InlineKeyboardButton(text="Похожие (3)", callback_data=f"sim:{combo_id}:d:{combo_id}"),
        ],
        [
            InlineKeyboardButton(
                text="Уже в шпаргалке" if saved else "+ В шпаргалку",
                callback_data=f"add_mmt:{combo_id}:d:{combo_id}",
            ),
            InlineKeyboardButton(text="Моя шпаргалка", callback_data="shpar:0"),
        ],
    ])
    return text, kb


# ---------- Обработчики команд и инлайн-кнопок ----------

@dp.message(CommandStart())
async def on_start(message: Message, command: CommandObject) -> None:
    arg = (command.args or "").strip()
    user = message.from_user

    if arg.startswith("mmt_"):
        raw_id = arg[4:]
        if raw_id.isdigit():
            direct = build_direct_mmt_card_view(user.id if user else None, int(raw_id))
            if direct:
                text, kb = direct
                await message.answer(text, reply_markup=kb, disable_web_page_preview=True)
                return

    if arg.startswith("s_") and user:
        status, claimed_items = claim_draft(arg, user.id, user.username or "")
        if status == "not_found":
            text, kb = build_start_view(user.id)
            await message.answer("Ссылка на шпаргалку не найдена или устарела.\n\n" + text, reply_markup=kb)
            return
        if status == "already_other":
            text, kb = build_start_view(user.id)
            await message.answer("Эта ссылка уже использована другим аккаунтом.\n\n" + text, reply_markup=kb)
            return
        chunks = format_claimed_draft_chunks(claimed_items)
        saved_rows = [
            [InlineKeyboardButton(text="Моя шпаргалка", callback_data="shpar:0")],
        ]
        if WEBAPP_URL.startswith(("https://", "http://")):
            saved_rows.append([InlineKeyboardButton(text="Открыть сайт MyStudex", url=WEBAPP_URL)])
        saved_kb = InlineKeyboardMarkup(inline_keyboard=saved_rows)
        for idx, chunk in enumerate(chunks):
            rm = saved_kb if idx == len(chunks) - 1 else None
            await message.answer(chunk, reply_markup=rm, disable_web_page_preview=True)
        return

    if arg.startswith("u_"):
        try:
            record_bot_start_attribution(user.id if user else None, arg)
        except Exception:
            pass

    if arg.lower() == "saved" and user:
        text, kb = build_saved_slider_view(user.id, 0)
        await message.answer(text, reply_markup=kb, disable_web_page_preview=True)
        return

    text, kb = build_start_view(user.id if user else None)
    await message.answer(text, reply_markup=kb, disable_web_page_preview=True)


@dp.message(Command("saved"))
async def on_saved_cmd(message: Message) -> None:
    if not message.from_user:
        return
    text, kb = build_saved_slider_view(message.from_user.id, 0)
    await message.answer(text, reply_markup=kb, disable_web_page_preview=True)


@dp.callback_query(F.data == "go_start")
async def on_go_start(callback: CallbackQuery) -> None:
    text, kb = build_start_view(callback.from_user.id)
    await safe_edit(callback, text, kb)
    await callback.answer()


@dp.callback_query(F.data == "noop")
async def on_noop(callback: CallbackQuery) -> None:
    await callback.answer()


@dp.callback_query(F.data == "open_saved")
async def on_open_saved_legacy(callback: CallbackQuery) -> None:
    text, kb = build_saved_slider_view(callback.from_user.id, 0)
    await safe_edit(callback, text, kb)
    await callback.answer()


@dp.callback_query(F.data.startswith("shpar:"))
async def on_shpar_slide(callback: CallbackQuery) -> None:
    try:
        idx = int(callback.data.split(":", 1)[1])
    except ValueError:
        idx = 0
    text, kb = build_saved_slider_view(callback.from_user.id, idx)
    await safe_edit(callback, text, kb)
    await callback.answer()


@dp.callback_query(F.data == "shpar_table")
async def on_shpar_table(callback: CallbackQuery) -> None:
    text, kb = build_table_summary_view(callback.from_user.id)
    await safe_edit(callback, text, kb)
    await callback.answer()


@dp.callback_query(F.data.startswith("mmt_card:"))
async def on_mmt_card(callback: CallbackQuery) -> None:
    try:
        combo_id = int(callback.data.split(":", 1)[1])
    except ValueError:
        await callback.answer("Программа не найдена.", show_alert=True)
        return
    direct = build_direct_mmt_card_view(callback.from_user.id, combo_id)
    if not direct:
        await callback.answer("Программа не найдена.", show_alert=True)
        return
    text, kb = direct
    await safe_edit(callback, text, kb)
    await callback.answer()


@dp.callback_query(F.data.startswith("uni_detail:"))
async def on_uni_detail(callback: CallbackQuery) -> None:
    parts = callback.data.split(":")
    try:
        combo_id = int(parts[1])
        mode = parts[2] if len(parts) > 2 else "s"
        idx = int(parts[3]) if len(parts) > 3 else 0
    except ValueError:
        await callback.answer("Не удалось открыть сведения о вузе.", show_alert=True)
        return
    if mode == "d":
        back_cb = f"mmt_card:{combo_id}"
    elif mode == "s":
        back_cb = f"shpar:{idx}"
    else:
        back_cb = f"pick_search:{idx}"
    text, kb = build_uni_detail_view(combo_id, back_cb)
    await safe_edit(callback, text, kb)
    await callback.answer()


@dp.callback_query(F.data.startswith("sim:"))
async def on_similar(callback: CallbackQuery) -> None:
    parts = callback.data.split(":")
    try:
        combo_id = int(parts[1])
        mode = parts[2] if len(parts) > 2 else "s"
        idx = int(parts[3]) if len(parts) > 3 else 0
    except ValueError:
        await callback.answer("Не удалось загрузить похожие программы.", show_alert=True)
        return
    if mode == "d":
        back_cb = f"mmt_card:{combo_id}"
    elif mode == "s":
        back_cb = f"shpar:{idx}"
    else:
        back_cb = f"pick_search:{idx}"
    text, kb = build_similar_view(combo_id, back_cb, mode, idx)
    await safe_edit(callback, text, kb)
    await callback.answer()


@dp.callback_query(F.data.startswith("del_idx:"))
async def on_del_idx(callback: CallbackQuery) -> None:
    parts = callback.data.split(":")
    try:
        row_id = int(parts[1])
        idx = int(parts[2]) if len(parts) > 2 else 0
    except ValueError:
        await callback.answer("Неверный ID.", show_alert=True)
        return
    delete_saved_row(callback.from_user.id, row_id)
    text, kb = build_saved_slider_view(callback.from_user.id, max(0, idx - 1))
    await safe_edit(callback, text, kb)
    await callback.answer("Удалено из шпаргалки.")


@dp.callback_query(F.data.startswith("add_mmt:"))
async def on_add_mmt(callback: CallbackQuery) -> None:
    parts = callback.data.split(":")
    try:
        combo_id = int(parts[1])
        mode = parts[2] if len(parts) > 2 else "s"
        idx = int(parts[3]) if len(parts) > 3 else 0
    except ValueError:
        await callback.answer("Ошибка добавления.", show_alert=True)
        return
    ok, msg = save_mmt_program(callback.from_user.id, callback.from_user.username or "", combo_id)
    await callback.answer(msg, show_alert=not ok)
    if mode == "d":
        direct = build_direct_mmt_card_view(callback.from_user.id, combo_id)
        if direct:
            text, kb = direct
            await safe_edit(callback, text, kb)
    elif mode == "q":
        hits = LAST_SEARCH_CACHE.get(callback.from_user.id, [])
        if 0 <= idx < len(hits):
            text, kb = build_search_card_view(callback.from_user.id, hits[idx], idx)
            await safe_edit(callback, text, kb)


@dp.callback_query(F.data.startswith("add_world:"))
async def on_add_world(callback: CallbackQuery) -> None:
    parts = callback.data.split(":")
    if len(parts) < 2:
        await callback.answer("Ошибка добавления.", show_alert=True)
        return
    oid = parts[1]
    mode = parts[2] if len(parts) > 2 else "w"
    idx = int(parts[3]) if len(parts) > 3 and parts[3].isdigit() else 0
    ok, msg = save_world_uni(callback.from_user.id, callback.from_user.username or "", oid)
    await callback.answer(msg, show_alert=not ok)
    if mode == "w":
        text, kb = build_world_browse_view(callback.from_user.id, idx)
        await safe_edit(callback, text, kb)
    elif mode == "q":
        hits = LAST_SEARCH_CACHE.get(callback.from_user.id, [])
        if 0 <= idx < len(hits):
            text, kb = build_search_card_view(callback.from_user.id, hits[idx], idx)
            await safe_edit(callback, text, kb)


@dp.callback_query(F.data.startswith("world_top:"))
async def on_world_top(callback: CallbackQuery) -> None:
    try:
        idx = int(callback.data.split(":", 1)[1])
    except ValueError:
        idx = 0
    text, kb = build_world_browse_view(callback.from_user.id, idx)
    await safe_edit(callback, text, kb)
    await callback.answer()


@dp.callback_query(F.data.startswith("prompt_search:"))
async def on_prompt_search(callback: CallbackQuery) -> None:
    text = (
        "<b>Поиск по базе Studex</b>\n\n"
        "Отправьте в чат название специальности, вуза или города — например:\n"
        "▪ <code>программирование</code>\n"
        "▪ <code>ТНУ</code> или <code>ТГМУ</code>\n"
        "▪ <code>Harvard</code> или <code>Oxford</code>"
    )
    kb = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="← Главная", callback_data="go_start")]])
    await safe_edit(callback, text, kb)
    await callback.answer()


@dp.callback_query(F.data.startswith("pick_search:"))
async def on_pick_search(callback: CallbackQuery) -> None:
    try:
        pos = int(callback.data.split(":", 1)[1])
    except ValueError:
        await callback.answer("Повторите поиск.", show_alert=True)
        return
    hits = LAST_SEARCH_CACHE.get(callback.from_user.id, [])
    if not (0 <= pos < len(hits)):
        await callback.answer("Результаты устарели — отправьте запрос ещё раз.", show_alert=True)
        return
    text, kb = build_search_card_view(callback.from_user.id, hits[pos], pos)
    await safe_edit(callback, text, kb)
    await callback.answer()


@dp.callback_query(F.data == "back_search")
async def on_back_search(callback: CallbackQuery) -> None:
    hits = LAST_SEARCH_CACHE.get(callback.from_user.id, [])
    if not hits:
        text, kb = build_start_view(callback.from_user.id)
        await safe_edit(callback, text, kb)
        await callback.answer()
        return
    text, kb = build_search_results_view("последний запрос", hits)
    await safe_edit(callback, text, kb)
    await callback.answer()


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

    owner = row["claimed_by_username"] if row and row["claimed_by_username"] else agency_label
    claimed_kb = InlineKeyboardMarkup(inline_keyboard=[[
        InlineKeyboardButton(text=f"В работе у {owner}", callback_data="claimed_noop")
    ]])

    if callback.message:
        try:
            await callback.message.edit_reply_markup(reply_markup=claimed_kb)
        except Exception as e:
            logging.warning("Не удалось обновить кнопку лида #%s: %s", lead_id, e)

    if won:
        await callback.answer(f"Лид #{lead_id} закреплён за {owner}.", show_alert=False)
    else:
        await callback.answer(f"Заявку уже забрал партнёр {owner}.", show_alert=True)


@dp.callback_query(F.data == "claimed_noop")
async def on_claimed_noop(callback: CallbackQuery) -> None:
    await callback.answer("Эта заявка уже в работе.", show_alert=False)


# ---------- Свободный текстовый поиск в чате ----------

@dp.message(F.text & ~F.text.startswith("/"))
async def on_text_search(message: Message) -> None:
    if not message.from_user or not message.text:
        return
    query = message.text.strip()
    if len(query) < 2:
        return
    hits = search_catalog(query)
    LAST_SEARCH_CACHE[message.from_user.id] = hits
    text, kb = build_search_results_view(query, hits)
    await message.answer(text, reply_markup=kb, disable_web_page_preview=True)


# ---------- Запуск ----------

async def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    if not BOT_TOKEN:
        logging.warning("BOT_TOKEN не задан — запуск Telegram-бота пропущен.")
        return

    ensure_bot_tables()
    bot = Bot(token=BOT_TOKEN, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    try:
        try:
            await bot.set_my_commands([
                BotCommand(command="start", description="Главная и поиск Studex"),
                BotCommand(command="saved", description="Моя шпаргалка (слайдер)"),
            ])
            me = await bot.get_me()
            logging.info(
                "Бот запущен: @%s (MMT=%d, World=%d, Contacts=%d)",
                me.username, len(MMT_LIST), len(WORLD_LIST), len(CONTACTS_LIST),
            )
        except Exception as e:
            logging.warning("Временная ошибка Telegram при старте (%s) — продолжаю polling…", e)
        await dp.start_polling(bot)
    finally:
        await bot.session.close()


if __name__ == "__main__":
    asyncio.run(main())
