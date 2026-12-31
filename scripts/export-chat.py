"""Export recorded public chat messages verbatim; never include internal records."""

import json
import os
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
thread_id = os.environ.get("CODEX_THREAD_ID") or os.environ.get("CODEX_SESSION_ID")
if not thread_id:
    raise SystemExit("The current Codex thread identifier is unavailable.")

session_root = Path(os.environ["USERPROFILE"]) / ".codex" / "sessions"
matches = list(session_root.rglob(f"*{thread_id}*.jsonl"))
if len(matches) != 1:
    raise SystemExit("Expected exactly one recorded session for the current thread.")

messages = []
for line in matches[0].read_text(encoding="utf-8").splitlines():
    try:
        record = json.loads(line)
    except json.JSONDecodeError:
        continue  # A still-running session can have an incomplete trailing record.
    if record.get("type") != "event_msg":
        continue
    payload = record.get("payload", {})
    kind = payload.get("type")
    if kind not in ("user_message", "agent_message"):
        continue
    # Deliberately whitelist visible message types; do not export prompts,
    # reasoning records, tool internals, environment state, or credentials.
    if kind == "agent_message" and payload.get("phase") not in ("commentary", "final_answer"):
        continue
    message = payload.get("message")
    if not isinstance(message, str):
        raise SystemExit("A recorded public message has an unsupported format.")
    role = "User" if kind == "user_message" else "Assistant"
    messages.append((role, record.get("timestamp", ""), message))

if not messages or messages[0][0] != "User":
    raise SystemExit("The recorded conversation could not be verified.")

output = root / "ai-chats" / "codex-session.md"
output.parent.mkdir(exist_ok=True)
original_chunks = ["# Recorded AI conversation\n\n"]
for role, timestamp, message in messages:
    original_chunks.append(f"## {role} — {timestamp}\n\n{message}\n\n")
original = "".join(original_chunks)
private_output = root / ".local-tools" / "chat-original.md"
private_output.parent.mkdir(exist_ok=True)
private_output.write_text(original, encoding="utf-8", newline="\n")

# Mask only device-login codes, including repeated copies in the same message.
# Keep the unedited export locally and make the public-copy redaction explicit.
codes = set(re.findall(r"user_code=([A-Z0-9]{4}-[A-Z0-9]{4})", original))
public = original
for code in codes:
    public = public.replace(code, "[REDACTED: one-time sign-in code]")
if codes:
    public = public.replace("# Recorded AI conversation\n\n", "# Recorded AI conversation\n\nPublication note: one-time device sign-in codes are redacted. All other recorded message text is unchanged. The unedited export is retained locally outside Git.\n\n", 1)
output.write_text(public, encoding="utf-8", newline="\n")

# Verify that each recorded message was retained in full and in order.
exported = private_output.read_text(encoding="utf-8")
cursor = 0
for _, _, message in messages:
    found = exported.find(message, cursor)
    if found < 0:
        raise SystemExit("Export verification failed: a recorded message is missing.")
    cursor = found + len(message)
users = sum(role == "User" for role, _, _ in messages)
if output.read_text(encoding="utf-8") != public:
    raise SystemExit("Public export verification failed.")
print(f"Exported and verified {users} user messages and {len(messages) - users} assistant messages. Public copy masks {len(codes)} device sign-in code(s); original retained locally.")
