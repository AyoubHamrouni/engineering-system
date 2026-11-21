def run_daily(store, mailer, today):
    """Runs once a day. Returns a short summary dict."""
    open_count = sum(1 for i in store.all() if not i.paid)
    return {"open": open_count}
