"""Check the complete production web bundle in every APK for this version."""
from pathlib import Path
from zipfile import ZipFile
import json

root = Path(__file__).resolve().parents[1]
version = json.loads((root / "package.json").read_text(encoding="utf-8"))["version"]
web = root / "dist"
assets = {p.relative_to(web).as_posix(): p for p in web.rglob("*") if p.is_file()}
for required in ("index.html", "ocr/chi_sim.traineddata", "ocr/eng.traineddata"):
    if required not in assets:
        raise ValueError("Missing from web build: " + required)

for variant in ("release", "debug"):
    file = root / f"shiti-{version}-{variant}.apk"
    with ZipFile(file) as apk:
        for name, path in assets.items():
            if apk.read("assets/public/" + name) != path.read_bytes():
                raise ValueError(f"{variant}: {name} differs from production build")
    print(file.name, len(assets), "assets OK")
