"""Жишээ кинонуудыг өгөгдлийн санд нэмнэ (сайт хоосон харагдахгүйн тулд).

Blender Foundation-ий CC BY лицензтэй нээлттэй кинонууд. Видео нь нийтийн туршилтын
HLS урсгалууд (Монгол дубляжгүй) — жинхэнэ контентоо Cloudflare Stream-д байршуулаад
админ хэсгээс солино.

Хэрэглээ:
    python scripts/seed.py            # нэмэх / шинэчлэх
    python scripts/seed.py --remove   # жишээ кинонуудыг устгах
"""
import sys

from supa import rest

CC_BY_3 = "https://creativecommons.org/licenses/by/3.0/"

FILMS = [
    {
        "film": {
            "slug": "sintel",
            "title": "Синтел",
            "original_title": "Sintel",
            "genre": "Уран зөгнөл",
            "description": "Ганцаардмал охин Синтел шархадсан луугийн бяцхан зулзагыг асран халамжилна. "
            "Гэтэл нэг өдөр түүнийг булаагдахад охин алс хол аялалд гарна.",
            "license_type": "CC BY 3.0",
            "license_url": CC_BY_3,
            "attribution": "© Blender Foundation | durian.blender.org",
        },
        "episodes": [
            {"number": 1, "title": "Луу", "is_free": True, "duration_seconds": 888,
             "video_uid": "https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8"},
        ],
    },
    {
        "film": {
            "slug": "big-buck-bunny",
            "title": "Том Бак туулай",
            "original_title": "Big Buck Bunny",
            "genre": "Инээдмийн хүүхэлдэйн кино",
            "description": "Ойн номхон аварга туулайг гурван дээрэлхүү мэрэгч шоолон доромжилно. "
            "Тэвчээр нь барагдахад туулай хариугаа авах ухаалаг төлөвлөгөө гаргана.",
            "license_type": "CC BY 3.0",
            "license_url": CC_BY_3,
            "attribution": "© Blender Foundation | peach.blender.org",
        },
        "episodes": [
            {"number": 1, "title": "Ойн өглөө", "is_free": True, "duration_seconds": 596,
             "video_uid": "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8"},
        ],
    },
    {
        "film": {
            "slug": "tears-of-steel",
            "title": "Гангийн нулимс",
            "original_title": "Tears of Steel",
            "genre": "Шинжлэх ухааны уран зөгнөл",
            "description": "Ирээдүйн Амстердамд хэсэг эрдэмтэд роботуудын довтолгооноос дэлхийг аврахын тулд "
            "өнгөрсөн нэгэн гунигтай салалтыг дахин бүтээх ёстой болно.",
            "license_type": "CC BY 3.0",
            "license_url": CC_BY_3,
            "attribution": "© Blender Foundation | mango.blender.org",
        },
        "episodes": [
            {"number": 1, "title": "Гүүрэн дээр", "is_free": True, "duration_seconds": 734,
             "video_uid": "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8"},
            {"number": 2, "title": "Туршилт (захиалгатай анги)", "is_free": False, "duration_seconds": 734,
             "video_uid": "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8"},
        ],
    },
]


def seed():
    for item in FILMS:
        film = {**item["film"], "is_published": True}
        rows = rest("POST", "films", params={"on_conflict": "slug"}, json=film,
                    prefer="resolution=merge-duplicates,return=representation")
        film_id = rows[0]["id"]
        eps = [{**e, "film_id": film_id} for e in item["episodes"]]
        rest("POST", "episodes", params={"on_conflict": "film_id,number"}, json=eps,
             prefer="resolution=merge-duplicates")
        print(f"✓ {film['title']} ({len(eps)} анги)")


def remove():
    slugs = ",".join(f["film"]["slug"] for f in FILMS)
    rest("DELETE", "films", params={"slug": f"in.({slugs})"})
    print("✓ Жишээ кинонууд устгагдлаа.")


if __name__ == "__main__":
    remove() if "--remove" in sys.argv else seed()
