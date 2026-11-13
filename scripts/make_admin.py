"""Хэрэглэгчийг админ болгоно (эсвэл эрхийг нь хасна).

Эхлээд тухайн хүн сайт дээр нэг удаа нэвтэрсэн байх ёстой.

Хэрэглээ:
    python scripts/make_admin.py bat@gmail.com
    python scripts/make_admin.py bat@gmail.com --revoke
"""
import sys

from supa import find_user_id, rest

if len(sys.argv) < 2:
    sys.exit(__doc__)

email = sys.argv[1]
role = "user" if "--revoke" in sys.argv else "admin"
uid = find_user_id(email)
rest("PATCH", "profiles", params={"id": f"eq.{uid}"}, json={"role": role})
print(f"✓ {email} → {role}")
