class Mailer:
    """Collects outgoing mail. A real SMTP sender implements the same send()."""

    def __init__(self):
        self.outbox = []

    def send(self, to, subject, body):
        self.outbox.append({"to": to, "subject": subject, "body": body})
