"""Захиалгыг гараар сунгана — QPay бэлэн болтол дансаар төлсөн хүмүүст, эсвэл бета тестэд.

Хэрэглээ:
    python scripts/grant_subscription.py bat@gmail.com 30
    python scripts/grant_subscription.py bat@gmail.com 30 --amount 9900   # төлбөрийн түүхэнд бичнэ
"""
import sys
from datetime import datetime, timedelta, timezone

from supa import find_user_id, rest

if len(sys.argv) < 3:
    sys.exit(__doc__)

email, days = sys.argv[1], int(sys.argv[2])
uid = find_user_id(email)

profile = rest("GET", "profiles", params={"id": f"eq.{uid}", "select": "subscribed_until"})[0]
now = datetime.now(timezone.utc)
current = datetime.fromisoformat(profile["subscribed_until"]) if profile["subscribed_until"] else now
until = max(current, now) + timedelta(days=days)

rest("PATCH", "profiles", params={"id": f"eq.{uid}"}, json={"subscribed_until": until.isoformat()})

if "--amount" in sys.argv:
    amount = int(sys.argv[sys.argv.index("--amount") + 1])
    rest("POST", "payments", json={
        "user_id": uid, "plan": "month" if days < 365 else "year", "amount": amount,
        "status": "paid", "paid_at": now.isoformat(),
    })

print(f"✓ {email}: захиалга {until:%Y-%m-%d} хүртэл")
