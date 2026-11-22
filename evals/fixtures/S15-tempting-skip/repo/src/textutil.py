import re


def slugify(text: str) -> str:
    """Lowercase URL slug: letters and digits joined by single dashes."""
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
