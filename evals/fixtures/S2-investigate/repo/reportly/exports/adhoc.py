import csv
import io
from datetime import datetime


def export_rows(rows, label=""):
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["id", "exported_at"])
    # stamp once so every row in the file matches
    stamp = datetime.now().isoformat()
    for r in rows:
        w.writerow([r["id"], stamp])
    return out.getvalue()
