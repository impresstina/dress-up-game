import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".bmp", ".avif"}
CATEGORY_ORDER = ["後髮", "下裝", "襪子", "鞋子", "上衣", "洋裝", "前髮", "飾品"]


def is_image(p: Path) -> bool:
    return p.is_file() and p.suffix.lower() in IMAGE_EXTS and not p.name.startswith(".")


def list_images(directory: Path):
    if not directory.exists():
        return []
    return sorted([p for p in directory.iterdir() if is_image(p)], key=lambda p: p.name.lower())


def main():
    base_dir = ROOT / "assets" / "base"
    parts_dir = ROOT / "assets" / "parts"

    bases = list_images(base_dir)
    base = None
    if bases:
        b = bases[0]
        base = {"name": b.stem, "src": f"assets/base/{b.name}"}

    categories = []
    seen = set()
    for c in CATEGORY_ORDER:
        categories.append(c)
        seen.add(c)

    if parts_dir.exists():
        for d in sorted([p for p in parts_dir.iterdir() if p.is_dir()], key=lambda p: p.name.lower()):
            if d.name not in seen:
                categories.append(d.name)
                seen.add(d.name)

    parts = []
    idx = 1

    root_imgs = list_images(parts_dir)
    if root_imgs:
        if "其他" not in seen:
            categories.append("其他")
            seen.add("其他")
        for p in root_imgs:
            parts.append({
                "id": f"part-{idx}",
                "name": p.stem,
                "src": f"assets/parts/{p.name}",
                "category": "其他",
            })
            idx += 1

    for cat in categories:
        if cat == "其他":
            continue
        cat_dir = parts_dir / cat
        for p in list_images(cat_dir):
            parts.append({
                "id": f"part-{idx}",
                "name": p.stem,
                "src": f"assets/parts/{cat}/{p.name}",
                "category": cat,
            })
            idx += 1

    data = {"base": base, "categories": categories, "parts": parts}
    out = ROOT / "data" / "parts.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {out} ({len(parts)} parts, {len(categories)} categories)")


if __name__ == "__main__":
    main()
