class InvoiceStore:
    """In-memory store; production swaps in a database-backed one with the same interface."""

    def __init__(self, invoices=None):
        self._invoices = list(invoices or [])

    def all(self):
        return list(self._invoices)

    def add(self, invoice):
        self._invoices.append(invoice)
