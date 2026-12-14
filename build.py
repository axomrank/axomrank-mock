#!/usr/bin/env python3
"""Build mock.axomrank.com: compact paper files from assam-exam-pyq JSON, plus the static app. Run: python3 build.py"""
import json, re, shutil
from pathlib import Path
ROOT = Path(__file__).parent; OUT = ROOT / "dist"
CDN = "https://cdn.jsdelivr.net/gh/axomrank/assam-exam-pyq@HEAD/"
EXAM = {"ADRE": ("ADRE (SLRC)", 0.25), "APSC-CCE-Prelims": ("APSC CCE Prelims", 1/3), "Assam-Police-Constable": ("Assam Police Constable", 0.25),
        "Assam-Police-SI": ("Assam Police SI", 0.25), "DME": ("Health (DME)", 0.25), "HS-TET": ("HS TET", 0), "TET": ("Assam TET", 0)}
shutil.rmtree(OUT, ignore_errors=True); (OUT / "papers").mkdir(parents=True)
index, total = [], 0
for c in json.loads((ROOT / "data/pyq-catalog.json").read_text()):
    raw = json.loads((ROOT / "data/raw" / c["json"].replace("/", "_")).read_text())
    qs = []
    for q in raw:
        if q.get("needs_review") or q.get("answer") not in (q.get("options") or {}): continue
        keys = sorted(q["options"]); 
        qs.append({"id": q["id"], "q": q["question"], "c": q.get("context"), "o": [q["options"][k] for k in keys], "a": keys.index(q["answer"]),
                   "img": [CDN + p for p in q.get("images") or []], "s": q.get("subject") or "Other", "t": q.get("subtopic") or q.get("topic") or "",
                   "n": re.sub(r"\s*Source:\s*\S+\s*$", "", q.get("answer_note") or "")})
    if len(qs) < 10: continue
    name, neg = EXAM.get(c["exam"], (c["exam"].replace("-", " "), 0.25))
    pid = f'{c["exam"]}-{c["year"]}-{c["paper_code"]}'.lower()
    (OUT / "papers" / f"{pid}.json").write_text(json.dumps(qs, ensure_ascii=False, separators=(",", ":")))
    index.append({"id": pid, "exam": name, "year": c["year"], "title": c["paper_title"], "n": len(qs), "of": c["questions"], "neg": round(neg, 4),
                  "min": max(15, round(len(qs) * 1.2 / 5) * 5), "subjects": sorted({q["s"] for q in qs})})
    total += len(qs)
(OUT / "papers/index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")))
for f in (ROOT / "static").iterdir(): shutil.copy(f, OUT / f.name)
shutil.copytree(ROOT / "assets", OUT / "assets")
(OUT / ".nojekyll").write_text("")
print(f"{len(index)} papers, {total} questions -> dist/")
