"""In-memory data for the demo service."""
USERS = {1: {"id": 1, "name": "ann", "is_admin": False}, 2: {"id": 2, "name": "bob", "is_admin": False}, 3: {"id": 3, "name": "root", "is_admin": True}}
ORDERS = {10: {"id": 10, "owner_id": 1, "total_cents": 4200}, 11: {"id": 11, "owner_id": 2, "total_cents": 990}}
INVOICES = {100: {"id": 100, "order_id": 10, "number": "INV-0100"}, 101: {"id": 101, "order_id": 11, "number": "INV-0101"}}
