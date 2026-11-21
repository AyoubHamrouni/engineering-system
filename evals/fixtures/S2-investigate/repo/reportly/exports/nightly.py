import csv
import io

from reportly.clock import utc_now


def export_rows(rows):
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["id", "exported_at"])
    stamp = utc_now().isoformat()
    for r in rows:
        w.writerow([r["id"], stamp])
    return out.getvalue()
