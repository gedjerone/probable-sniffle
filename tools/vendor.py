"""Reproduce the curated local references from pinned upstream commits."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json
from urllib.request import urlopen

sources = [
    ("shadcn-ui/ui", "c666d3cf934de461faf5ebfb24717cf06ab3bbd5", "skills/shadcn", "LICENSE.md"),
    ("resend/resend-skills", "5ac4f42e1b50a6f507c77195c36c1cbde0484725", "skills/resend", "LICENSE"),
    ("DietrichGebert/ponytail", "4b36f09c2754e7663f93afe1ee8b79b684e59356", "skills/ponytail", "LICENSE"),
    ("vercel/next.js", "cbaa5aab2ad66fb2f6a9494a787fc919f2cbb673", "skills/next-cache-components-optimizer", "license.md"),
    ("pbakaus/impeccable", "d5d8b7526ed8818e8715ae446ed60dc3d949c900", ".agents/skills/impeccable/reference", "LICENSE"),
]

def fetch(item):
    dest, url = item
    data = urlopen(url, timeout=40).read()
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)

for repo, sha, directory, license_file in sources:
    tree = json.load(urlopen(f"https://api.github.com/repos/{repo}/git/trees/{sha}?recursive=1"))
    base = f"https://raw.githubusercontent.com/{repo}/{sha}/"
    target = Path("skills") / ("vibe-design/impeccable" if repo.startswith("pbakaus") else Path(directory).name)
    jobs = [(target / license_file, base + license_file)]
    for item in tree["tree"]:
        path = item["path"]
        if not path.startswith(directory + "/") or item["type"] != "blob":
            continue
        if repo.startswith("pbakaus") and Path(path).stem not in ("typography","color","layout","motion","critique-rubric","craft-floor","responsive","interaction"):
            continue
        if "/evals/" not in path:
            jobs.append((target / path.removeprefix(directory + "/"), base + path))
    print(repo, len(jobs))
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(fetch,jobs))
    (target/"SOURCE.txt").write_text(f"https://github.com/{repo}/tree/{sha}/{directory}\n")
