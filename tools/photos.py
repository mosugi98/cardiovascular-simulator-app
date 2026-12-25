"""Make the web pictures of the STEMI case from the originals in uji-gambar/."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCES = {
    "A1": "04-dasar-bersih", "A2": "A2", "B1": "B1", "B2": "B2", "B3": "B3", "B4": "B4",
    "C1": "C1", "C2": "C2", "D1": "D1", "Z1": "Z1", "Z2": "05-dekat-memburuk", "Z3": "Z3",
}

out = ROOT / "img" / "stemi"
out.mkdir(parents=True, exist_ok=True)
for code, name in SOURCES.items():
    with Image.open(ROOT / "uji-gambar" / f"{name}.jpeg") as im:
        im.convert("RGB").save(out / f"{code}.webp", "WEBP", quality=80, method=6)
    print(code, (out / f"{code}.webp").stat().st_size)
