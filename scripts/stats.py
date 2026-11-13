"""Платформын товч тайлан: хэрэглэгч, захиалга, орлого, хамгийн их үзсэн ангиуд.

Хэрэглээ:
    python scripts/stats.py
    python scripts/stats.py --csv payments.csv   # төлбөрүүдийг Excel-д нээх CSV болгох
"""
import csv
import sys
from collections import Counter
from datetime import datetime, timezone

from supa import rest

now = datetime.now(timezone.utc)
month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

profiles = rest("GET", "profiles", params={"select": "id,subscribed_until,created_at"})
payments = rest("GET", "payments", params={"select": "*", "order": "created_at.desc"})
progress = rest("GET", "watch_progress", params={"select": "episode_id,episodes(number,films(title))"})

active = [p for p in profiles if p["subscribed_until"] and datetime.fromisoformat(p["subscribed_until"]) > now]
paid = [p for p in payments if p["status"] == "paid"]
month_income = sum(p["amount"] for p in paid if p["paid_at"] and datetime.fromisoformat(p["paid_at"]) >= month_start)

print(f"Нийт хэрэглэгч      : {len(profiles)}")
print(f"Идэвхтэй захиалга   : {len(active)}")
print(f"Энэ сарын орлого    : {month_income:,}₮")
print(f"Нийт орлого         : {sum(p['amount'] for p in paid):,}₮")
print(f"Хүлээгдэж буй төлбөр: {sum(1 for p in payments if p['status'] == 'pending')}")

views = Counter(
    f"{r['episodes']['films']['title']} — {r['episodes']['number']}-р анги"
    for r in progress if r.get("episodes")
)
if views:
    print("\nХамгийн их үзсэн ангиуд:")
    for name, n in views.most_common(5):
        print(f"  {n:>4}  {name}")

if "--csv" in sys.argv:
    path = sys.argv[sys.argv.index("--csv") + 1]
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=["id", "user_id", "plan", "amount", "status", "qpay_invoice_id", "created_at", "paid_at"])
        w.writeheader()
        w.writerows(payments)
    print(f"\n✓ {len(payments)} төлбөр → {path}")
