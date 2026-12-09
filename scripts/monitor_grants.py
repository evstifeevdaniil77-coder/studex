#!/usr/bin/env python3
"""
Automated grant & scholarship URL monitor for Studex (mystudex.top).
Checks every university in public/data/world_ml.json that has a direct `grants_url`:
- HTTP 404 / 410 -> grants_status = "unavailable"
- HTTP 200 with closed-season stop phrases -> grants_status = "closed_for_season"
- HTTP 200 without stop phrases -> grants_status = "active"
- HTTP 403 / 429 or timeout/network error -> preserves previous grants_status, sets grants_check_note = "protected"
Writes last_verified_at (YYYY-MM-DD) and summary counts to public/data/grants_meta.json.
"""
import datetime
import json
import os
import re
from concurrent.futures import ThreadPoolExecutor, as_completed

try:
    import requests
    HAS_REQUESTS = True
except ImportError:
    HAS_REQUESTS = False
    import ssl
    import urllib.error
    import urllib.request

try:
    from bs4 import BeautifulSoup
    HAS_BS4 = True
except ImportError:
    HAS_BS4 = False

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
WORLD_PATH = os.path.join(ROOT, "public", "data", "world_ml.json")
META_PATH = os.path.join(ROOT, "public", "data", "grants_meta.json")

TIMEOUT_SEC = 8
MAX_WORKERS = 15

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}

CLOSED_STOP_PHRASES = (
    "applications are now closed",
    "applications are closed",
    "no longer accepting applications",
    "program has been discontinued",
    "program is suspended",
    "not accepting applications for 2026",
)


def extract_plain_text(html: str) -> str:
    if not html:
        return ""
    if HAS_BS4:
        soup = BeautifulSoup(html, "html.parser")
        for tag in soup(["script", "style", "noscript"]):
            tag.decompose()
        return soup.get_text(" ", strip=True).lower()
    # Lightweight fallback when bs4 is not installed
    cleaned = re.sub(r"<(script|style|noscript)[^>]*>.*?</\1>", " ", html, flags=re.I | re.S)
    cleaned = re.sub(r"<[^>]+>", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip().lower()


def fetch_url(url: str):
    """Returns (status_code: int | None, body_text: str)."""
    if HAS_REQUESTS:
        try:
            resp = requests.get(url, headers=HEADERS, timeout=TIMEOUT_SEC, allow_redirects=True)
            text = resp.text[:250_000] if resp.status_code == 200 else ""
            return resp.status_code, text
        except Exception:
            return None, ""
    else:
        ctx = ssl.create_default_context()
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
        req = urllib.request.Request(url, headers=HEADERS, method="GET")
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT_SEC, context=ctx) as resp:
                code = getattr(resp, "status", 200)
                raw = resp.read(250_000) if code == 200 else b""
                return code, raw.decode("utf-8", errors="ignore")
        except urllib.error.HTTPError as e:
            return e.code, ""
        except Exception:
            return None, ""


def check_university(uni: dict, today: str):
    url = str(uni.get("grants_url") or "").strip()
    if not (url.startswith("http://") or url.startswith("https://")):
        return None

    code, html = fetch_url(url)
    prev_status = uni.get("grants_status") or "active"

    if code in (404, 410):
        uni["grants_status"] = "unavailable"
        uni.pop("grants_check_note", None)
    elif code == 200:
        plain = extract_plain_text(html)
        if any(phrase in plain for phrase in CLOSED_STOP_PHRASES):
            uni["grants_status"] = "closed_for_season"
        else:
            uni["grants_status"] = "active"
        uni.pop("grants_check_note", None)
    else:
        # Network timeout, SSL issue, or bot protection (403/429/etc.) — do not falsely remove grant
        uni["grants_status"] = prev_status
        uni["grants_check_note"] = "protected"

    uni["grants_verified_at"] = today
    return uni["grants_status"], uni.get("grants_check_note")


def main():
    today = datetime.date.today().isoformat()
    with open(WORLD_PATH, "r", encoding="utf-8") as f:
        world = json.load(f)

    targets = [
        u for u in world
        if str(u.get("grants_url") or "").strip().startswith(("http://", "https://"))
    ]

    counts = {
        "checked": len(targets),
        "active": 0,
        "closed_for_season": 0,
        "unavailable": 0,
        "protected": 0,
    }

    print(f"[monitor_grants] Checking {len(targets)} university grant URLs (max_workers={MAX_WORKERS}, timeout={TIMEOUT_SEC}s)...")
    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as pool:
        futures = {pool.submit(check_university, u, today): u for u in targets}
        for fut in as_completed(futures):
            try:
                res = fut.result()
                if not res:
                    continue
                status, note = res
                if note == "protected":
                    counts["protected"] += 1
                if status in counts:
                    counts[status] += 1
            except Exception:
                counts["protected"] += 1

    with open(WORLD_PATH, "w", encoding="utf-8") as f:
        json.dump(world, f, ensure_ascii=False, separators=(",", ":"))

    meta = {
        "last_verified_at": today,
        **counts,
    }
    with open(META_PATH, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print(
        f"[monitor_grants] Done ({today}): checked={counts['checked']}, "
        f"active={counts['active']}, closed_for_season={counts['closed_for_season']}, "
        f"unavailable={counts['unavailable']}, protected={counts['protected']}"
    )


if __name__ == "__main__":
    main()
