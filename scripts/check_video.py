"""Эдиторуудын видео файлыг стандартын дагуу эсэхийг шалгана (Supabase хэрэггүй).

Стандарт: MP4, H.264 видео, AAC дуу, 1080p (эсвэл босоо 1080×1920), 48 kHz стерео,
хадмал нь тусдаа .vtt, файлын нэр `sintel-ep01.mp4` хэлбэртэй.

Шаардлага: ffprobe (ffmpeg-ийн хамт суулгана: winget install ffmpeg)

Хэрэглээ:
    python scripts/check_video.py D:/videos            # хавтас доторх бүх .mp4
    python scripts/check_video.py sintel-ep01.mp4
"""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

NAME_RE = re.compile(r"^[a-z0-9-]+-ep\d{2}\.mp4$")


def probe(path: Path) -> dict:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)],
        capture_output=True, text=True, check=True,
    ).stdout
    return json.loads(out)


def check(path: Path) -> list[str]:
    problems = []
    if not NAME_RE.match(path.name):
        problems.append("файлын нэр `кино-ep01.mp4` хэлбэртэй биш")
    info = probe(path)
    v = next((s for s in info["streams"] if s["codec_type"] == "video"), None)
    a = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    if not v:
        problems.append("видео урсгал алга")
    else:
        if v["codec_name"] != "h264":
            problems.append(f"видео кодек {v['codec_name']} (H.264 байх ёстой)")
        if (v["width"], v["height"]) not in [(1920, 1080), (1080, 1920)]:
            problems.append(f"хэмжээ {v['width']}×{v['height']} (1920×1080 эсвэл 1080×1920)")
    if not a:
        problems.append("дуу алга")
    else:
        if a["codec_name"] != "aac":
            problems.append(f"дууны кодек {a['codec_name']} (AAC байх ёстой)")
        if a.get("sample_rate") != "48000":
            problems.append(f"дууны давтамж {a.get('sample_rate')} Hz (48000 байх ёстой)")
        if a.get("channels") != 2:
            problems.append(f"{a.get('channels')} суваг (стерео байх ёстой)")
    if not path.with_suffix(".vtt").exists():
        problems.append(f"хадмал {path.with_suffix('.vtt').name} олдсонгүй")
    return problems


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    if not shutil.which("ffprobe"):
        sys.exit("✗ ffprobe олдсонгүй. `winget install ffmpeg` гэж суулгаад terminal-аа дахин нээнэ үү.")
    target = Path(sys.argv[1])
    files = sorted(target.glob("*.mp4")) if target.is_dir() else [target]
    bad = 0
    for f in files:
        problems = check(f)
        if problems:
            bad += 1
            print(f"✗ {f.name}")
            for p in problems:
                print(f"    – {p}")
        else:
            info = probe(f)
            mins = float(info["format"]["duration"]) / 60
            print(f"✓ {f.name}  ({mins:.1f} мин)")
    print(f"\n{len(files) - bad}/{len(files)} файл стандартад нийцэж байна.")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
