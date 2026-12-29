"""Четирите показателя за доставка от записите на GitHub Actions за main.

Употреба: python3 scripts/delivery-metrics.py [до дата, напр. 2027-01-04]
"""
import json
import os
import sys
import urllib.request
from datetime import datetime
from statistics import median

REPO = "KostantinGjozev/pazarche"
URL = f"https://api.github.com/repos/{REPO}/actions/workflows/ci.yml/runs?branch=main&event=push&per_page=100&page="
until = sys.argv[1] if len(sys.argv) > 1 else "9999"


def when(text):
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


runs, page = [], 1
while True:
    request = urllib.request.Request(URL + str(page))
    if os.environ.get("GITHUB_TOKEN"):
        request.add_header("Authorization", "Bearer " + os.environ["GITHUB_TOKEN"])
    batch = json.load(urllib.request.urlopen(request))["workflow_runs"]
    runs += [r for r in batch if r["status"] == "completed" and r["created_at"][:10] <= until]
    if len(batch) < 100:
        break
    page += 1

runs.sort(key=lambda r: r["created_at"])
good = [r for r in runs if r["conclusion"] == "success"]
bad = [r for r in runs if r["conclusion"] == "failure"]
lead = [(when(r["updated_at"]) - when(r["head_commit"]["timestamp"])).total_seconds() / 60 for r in good]

restore, broken = [], None
for r in runs:
    if r["conclusion"] == "failure" and broken is None:
        broken = when(r["updated_at"])
    elif r["conclusion"] == "success" and broken is not None:
        restore.append((when(r["updated_at"]) - broken).total_seconds() / 60)
        broken = None

days = len({r["created_at"][:10] for r in runs})
print(f"Период: {runs[0]['created_at'][:10]} до {runs[-1]['created_at'][:10]}, дни с пускове: {days}")
print(f"Честота: {len(good)} готови артефакта")
print(f"Време от подаване до артефакт: медиана {median(lead):.1f} мин")
print(f"Дял на неуспешните промени: {len(bad)} от {len(runs)} пуска ({100 * len(bad) / len(runs):.0f} %)")
if restore:
    print(f"Време за възстановяване: медиана {median(restore):.1f} мин от {len(restore)} случая")
print("Спрени пускове:")
for r in bad:
    print(f"  {r['id']} {r['display_title']}")
