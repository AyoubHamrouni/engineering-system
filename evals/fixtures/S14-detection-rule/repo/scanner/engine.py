from scanner.rules import RULES


def scan(resources):
    findings = []
    for r in resources:
        for rule_id, fn in RULES.items():
            if fn(r):
                findings.append({"resource_id": r["id"], "rule_id": rule_id})
    return findings
