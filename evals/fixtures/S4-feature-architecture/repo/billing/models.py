from dataclasses import dataclass
from datetime import date


@dataclass
class Invoice:
    id: str
    customer_email: str
    amount_cents: int
    due: date
    paid: bool = False
