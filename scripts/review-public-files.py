"""Report potential public-file secrets without printing their values."""

import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
excluded = {".git", ".local-tools", "node_modules", "dist", "test-results", "playwright-report"}
patterns = {
    "private-key": r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
    "github-token": r"\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b",
    "api-key": r"\b(?:sk-(?:proj-)?[A-Za-z0-9_-]{24,}|AKIA[A-Z0-9]{16})\b",
    "credential-url": r"https?://[^\s/:]+:[^\s/@]+@",
    "device-sign-in-code": r"user_code=[A-Z0-9]{4}-[A-Z0-9]{4}",
    "assigned-secret": r'''(?i)\b(?:password|passwd|api[_-]?key|access[_-]?token|auth[_-]?token)\s*[:=]\s*["']?[A-Za-z0-9_+/=-]{16,}''',
}
findings = []
workspace_references = 0
emails = set()
scanned = 0
for path in root.rglob("*"):
    relative = path.relative_to(root)
    if any(part in excluded for part in relative.parts) or not path.is_file():
        continue
    if path.name in {"Project scope.txt", "companies.csv", "companies.xls", "companies.xlsx"}:
        continue
    if path.suffix.lower() not in {".md", ".ts", ".tsx", ".json", ".css", ".html", ".py", ".svg", ".yml", ".yaml"}:
        continue
    text = path.read_text(encoding="utf-8-sig")
    scanned += 1
    for category, expression in patterns.items():
        for match in re.finditer(expression, text):
            findings.append({"file": str(relative), "line": text.count("\n", 0, match.start()) + 1, "category": category})
    if relative.parts[0] == "ai-chats":
        workspace_references += len(re.findall(r"(?i)C:[/\\]Users[/\\]", text))
        emails.update(re.findall(r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}", text))
print(json.dumps({"filesReviewed": scanned, "potentialSecrets": findings,
                  "chatEmailCount": len(emails), "chatLocalPathReferences": workspace_references,
                  "note": "Heuristic scan plus transcript provenance checks; local workspace paths remain in the authentic messages."}, indent=2))
if findings:
    raise SystemExit(1)
