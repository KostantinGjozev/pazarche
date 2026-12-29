"""Време за преминаване на позициите от датите на етикетите в GitHub.

Преминаването се брои от първото „2 в работа“ до „4 готово“.
"""
import json
import os
import urllib.request
from datetime import datetime
from statistics import median

BASE = "https://api.github.com/repos/KostantinGjozev/pazarche/issues"


def get(path):
    request = urllib.request.Request(BASE + path)
    if os.environ.get("GITHUB_TOKEN"):
        request.add_header("Authorization", "Bearer " + os.environ["GITHUB_TOKEN"])
    return json.load(urllib.request.urlopen(request))


def when(text):
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


times = []
for number in range(1, 6):
    title = get(f"/{number}")["title"]
    marks = [(e["label"]["name"], e["created_at"]) for e in get(f"/{number}/events?per_page=100") if e["event"] == "labeled"]
    start = next((t for name, t in marks if name == "2 в работа"), None)
    done = next((t for name, t in reversed(marks) if name == "4 готово"), None)
    returned = " (върната веднъж)" if any(name == "върнато" for name, _ in marks) else ""
    if start and done:
        minutes = (when(done) - when(start)).total_seconds() / 60
        times.append(minutes)
        print(f"{number}. {title}: {start} до {done}, {minutes:.0f} мин{returned}")
    else:
        print(f"{number}. {title}: не е завършена")
if times:
    print(f"Медиана: {median(times):.0f} мин от {len(times)} позиции")
