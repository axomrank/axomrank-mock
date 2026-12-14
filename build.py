#!/usr/bin/env python3
"""Build mock.axomrank.com: compact paper files from the hand-checked papers in assam-exam-pyq dataset/, plus the static app.
Refresh data/ from a checkout: copy pipeline/checked_bank/papers.json to data/papers.json and each
dataset/exams/<exam>/<cycle>/questions/<paper>.json to data/raw/<exam>_<cycle>_<paper>.json. Run: python3 build.py"""
import json, re, shutil
from pathlib import Path
ROOT = Path(__file__).parent; OUT = ROOT / "dist"
CDN = "https://cdn.jsdelivr.net/gh/axomrank/assam-exam-pyq@HEAD/"
EXAM = {"ADRE": ("ADRE (SLRC)", 0.25), "APSC-CCE-Prelims": ("APSC CCE Prelims", 1/3), "Assam-Police-Constable": ("Assam Police Constable", 0.25),
        "Assam-Police-SI": ("Assam Police SI", 0.25), "DME": ("Health (DME)", 0.25), "HS-TET": ("HS TET", 0), "TET": ("Assam TET", 0)}
shutil.rmtree(OUT, ignore_errors=True); (OUT / "papers").mkdir(parents=True)
index, total = [], 0
for c in json.loads((ROOT / "data/papers.json").read_text()):
    raw = json.loads((ROOT / "data/raw" / f'{c["exam"]}_{c["cycle"]}_{c["paper"]}.json').read_text())
    base = f'{CDN}dataset/exams/{c["exam"]}/{c["cycle"]}/'
    qs = []
    for q in raw:
        if q.get("needs_review") or q.get("answer") not in (q.get("options") or {}): continue
        keys = sorted(q["options"]); 
        qs.append({"id": q["id"], "q": q["question"], "c": q.get("context"), "o": [q["options"][k] for k in keys], "a": keys.index(q["answer"]),
                   "img": [base + p for p in q.get("images") or []], "s": q.get("subject") or "Other", "t": q.get("subtopic") or q.get("topic") or "",
                   "n": re.sub(r"\s*Source:\s*\S+\s*$", "", q.get("answer_note") or "")})
    if len(qs) < 10: continue
    name, neg = EXAM.get(c["exam"], (c["exam"].replace("-", " "), 0.25))
    pid = f'{c["exam"]}-{c["cycle"]}-{c["paper"]}'.lower()
    (OUT / "papers" / f"{pid}.json").write_text(json.dumps(qs, ensure_ascii=False, separators=(",", ":")))
    index.append({"id": pid, "exam": name, "year": int(c["cycle"]), "title": c["title"], "n": len(qs), "of": c["questions"], "neg": round(neg, 4),
                  "min": max(15, round(len(qs) * 1.2 / 5) * 5), "subjects": sorted({q["s"] for q in qs})})
    total += len(qs)
(OUT / "papers/index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")))
for f in (ROOT / "static").iterdir(): shutil.copy(f, OUT / f.name)
shutil.copytree(ROOT / "assets", OUT / "assets")
(OUT / ".nojekyll").write_text("")
print(f"{len(index)} papers, {total} questions -> dist/")
