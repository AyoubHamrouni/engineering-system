RULES = {}


def rule(rule_id):
    def deco(fn):
        RULES[rule_id] = fn
        return fn
    return deco


@rule("unencrypted-volume")
def unencrypted_volume(r):
    return r.get("type") == "volume" and not r.get("encrypted", False)
