"""Скриптүүдийн нийтлэг туслах: .env.local уншиж, Supabase REST API руу service role key-ээр хандана.

Анхаар: service role key бүх хамгаалалтыг давдаг. Эдгээр скриптийг зөвхөн өөрийн компьютер дээр ажиллуулна.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

import requests
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env.local")

URL = os.getenv("NEXT_PUBLIC_SUPABASE_URL", "").rstrip("/")
KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")

if not URL or not KEY:
    sys.exit(
        "✗ .env.local файлд NEXT_PUBLIC_SUPABASE_URL болон SUPABASE_SERVICE_ROLE_KEY алга.\n"
        "  .env.example-г хуулж .env.local болгоод утгуудаа бөглөнө үү."
    )

HEADERS = {
    "apikey": KEY,
    "Authorization": f"Bearer {KEY}",
    "Content-Type": "application/json",
}


def rest(method: str, path: str, *, params=None, json=None, prefer: str | None = None):
    """PostgREST (/rest/v1) руу хүсэлт илгээнэ."""
    headers = dict(HEADERS)
    if prefer:
        headers["Prefer"] = prefer
    r = requests.request(method, f"{URL}/rest/v1/{path}", headers=headers, params=params, json=json, timeout=30)
    if r.status_code >= 400:
        sys.exit(f"✗ {method} {path}: {r.status_code} {r.text}")
    return r.json() if r.text else None


def find_user_id(email: str) -> str:
    """Имэйлээр auth хэрэглэгчийн ID олно."""
    page = 1
    while True:
        r = requests.get(
            f"{URL}/auth/v1/admin/users",
            headers=HEADERS,
            params={"page": page, "per_page": 200},
            timeout=30,
        )
        r.raise_for_status()
        users = r.json().get("users", [])
        for u in users:
            if (u.get("email") or "").lower() == email.lower():
                return u["id"]
        if len(users) < 200:
            break
        page += 1
    sys.exit(f"✗ {email} имэйлтэй хэрэглэгч олдсонгүй. Эхлээд сайт дээр нэг удаа нэвтэрнэ үү.")
