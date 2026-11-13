"""supabase/migrations доторх SQL файлуудыг дарааллаар нь өгөгдлийн сан дээр ажиллуулна.

Хэрэглээ:
    python scripts/migrate.py

.env.local-д SUPABASE_DB_URL хэрэгтэй:
    Supabase → Project → Connect → "Session pooler" connection string
    (postgresql://postgres.xxxx:[PASSWORD]@aws-0-...pooler.supabase.com:5432/postgres)

SQL-ийг Supabase → SQL Editor-т гараар хуулж ажиллуулсан ч адилхан.
"""
import os
import sys
from pathlib import Path

import psycopg
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env.local")

db_url = os.getenv("SUPABASE_DB_URL")
if not db_url:
    sys.exit("✗ .env.local-д SUPABASE_DB_URL алга. Supabase → Connect → Session pooler-оос хуулна уу.")

files = sorted((ROOT / "supabase" / "migrations").glob("*.sql"))
with psycopg.connect(db_url, autocommit=True) as conn:
    for f in files:
        print(f"→ {f.name} ажиллуулж байна…")
        conn.execute(f.read_text(encoding="utf-8"))
print(f"✓ {len(files)} migration амжилттай.")
