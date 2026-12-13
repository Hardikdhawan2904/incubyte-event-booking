"""Copy the Claude Code transcripts for this kata into prompts/, redacted.

Run from the repo root: python prompts/export.py

- The Incubyte session(s) are copied whole.
- The other session also held unrelated personal job-search conversation, so
  only its Incubyte turns are copied: from the first Incubyte message onward,
  minus the turns listed in SKIP_TURNS (job search, context summaries) and
  anything after CHECKED_UNTIL.
- Messages are not edited. Redacted: emails (except example addresses),
  phone numbers, CGPA, the other employer's name, local paths, JWTs.
- Only conversation records (user, assistant, system) are kept. The CLI's
  internal records (request caches, file snapshots, UI state) are dropped:
  they repeat the conversation and, for the other session, its job-search part.
"""

import codecs
import json
import re
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
PROJECTS = Path.home() / ".claude" / "projects"


def project_dir(folder: Path) -> Path:
    return PROJECTS / re.sub(r"[:\\/]", "-", str(folder))


OTHER_SESSION = project_dir(Path.home() / "resume") / "9c2609c4-6f4c-43e2-a621-2168327bb4e7.jsonl"
FIRST_INCUBYTE_TURN = "174e3606-1604-48c1-aedf-087c08232274"  # "First see whats the assignment in incubyte"
SKIP_TURNS = {
    "919dc271-58d1-4f0b-a72e-e3986447e1b9",  # job search
    "0795da0a-5deb-4fad-9572-3dc001d6bde0",  # job search
    "bd4b4fb4-af9b-4724-816f-62508db72a0a",  # context summary of the whole session, mostly job search
    "74858e0d-a744-4c21-ba7f-b27c1dbab72f",  # job search ("Check mail")
    "caed79b1-eff1-4114-97a7-37c741180b2d",  # context summary of the whole session, mostly job search
}
# That session is still in use for other things: turns that start after the last
# one checked by hand are left out until someone checks them and moves this on.
CHECKED_UNTIL = "2026-12-12T11:08:00Z"
# Scratch scripts and files used to read the other session, and one search
# whose command listed company names from it.
OTHER_TRANSCRIPT_TOOLS = ["detail.txt", "resume_turns", "turns.py", "turns2.py", "scan.py", "ctx.py", "find_ids.py"]
OTHER_TRANSCRIPT_CALLS = {
    "toolu_01GKkqdYg6gDWnMkd8dUmysn",
    "toolu_01NT3nz2NjQdReEZ74uVxai2",
    "toolu_01HXAxyTvbE4zm5GBLrrE8Xs",
    "toolu_01QmrLjJQDRJ54SuC3utWidH",
    "toolu_01Hnxc641U3MHmSUJZF8AM5M",
    "toolu_016hp5NxfwJrQVVkzXcamfzH",
    "toolu_01LJo4v7Cs8dHXTy9aGVAYdT",
    "toolu_01Xh2yfeNVvjpM3FGJ1hPeAE",
    "toolu_01YbP1MhDQpFUeicdcYvraaq",
    "toolu_01JrfFehXqf7PnfrBfgrjbPh",
    "toolu_01JNYG9ECkRgJQuSmqRAaW9h",
    "toolu_01H1LVWh113uUzLH7i7wYq7B",
    "toolu_011577ZTgM2fBube23Wgm8Dr",
    "toolu_01WFa3uHH155FKAKWxZE9jMy",
    "toolu_01SbzDqni1qvrcQTGjqhJm6Q",
    "toolu_01TGsqnubwRZctdKyir6Nx1A",
    "toolu_01KNqaEcaPhEtfQjUzwtWtBa",
}
KEEP_TYPES = {"user", "assistant", "system"}
OTHER_TRANSCRIPT_NOTE = "[redacted: output from reading the other session's transcript, which includes unrelated job-search content]"

SAFE_EMAIL = re.compile(r"(example\.(com|org)|anthropic\.com|users\.noreply\.github\.com|\.test|pytest\.\w+|router\.\w+|app\.\w+)$", re.I)
REDACTIONS = [
    (re.compile(r"eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}"), "[jwt redacted]"),
    (re.compile(r"(?i)\bCGPA\b([^0-9\n]{0,12})\d{1,2}\.\d{1,2}"), r"CGPA\1[redacted]"),
    (re.compile(r"(?<![\w+/=.-])(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\w+/=-])"), "[phone redacted]"),
    (re.compile(r"(?i)[a-z]:(?:\\+|/)users(?:\\+|/)dhawa\b"), "<home>"),
    (re.compile(r"(?i)/c/users/dhawa\b"), "<home>"),
    (re.compile(r"C--Users-dhawa\b"), "<home>"),
    (re.compile(r"\bdhawa\b"), "<user>"),
]
# The CGPA value itself is read from the local, gitignored CLAUDE.md so it never
# lands in this script; it is redacted wherever it is quoted alone, escaped or not.
_cgpa = re.search(r"CGPA (\d+)\.(\d+)", (REPO / "CLAUDE.md").read_text(encoding="utf-8"))
REDACTIONS.append((re.compile(rf"(?<![\d.]){_cgpa[1]}\\*\.{_cgpa[2]}(?!\d)"), "[redacted]"))
EMAIL = re.compile(r"[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}")

# Likewise the other employer's and the placement portal's names come from the
# local, gitignored prompts/private-terms.json, so this script never names them.
# Each is also matched in rot13 (used in scan scripts so they never typed the names)
# and right after a literal "\b", as in regex source quoted in the logs.
_PRIVATE = json.loads((REPO / "prompts" / "private-terms.json").read_text(encoding="utf-8"))
for _replacement, _group in _PRIVATE.items():
    for _term in _group["patterns"]:
        for _form in (_term, codecs.decode(_term, "rot13")):
            REDACTIONS.append((
                re.compile(rf"(?:(?<!\w)|(?<=\\b))(?:{_form})(?!\w)", 0 if _group["case_sensitive"] else re.I),
                f"[{_replacement}]",
            ))


BASE64 = re.compile(r"[A-Za-z0-9+/=\s]{200,}")

# In the other session, a few Incubyte planning turns also held personal plans
# (another employer's test, the placement portal, college email, prep). Those sentences are
# replaced; sentences about Incubyte stay as they were. Sentences about redacting
# the logs mention the other employer but are about this kata, so they stay.
PLANS_NOTE = "[redacted: unrelated personal plans]"
OTHER_COMPANY_ANY_CASE = re.compile(rf"(?i)(?:(?<!\w)|(?<=\\b)){_PRIVATE['other company']['patterns'][0]}(?!\w)")
PLANS = re.compile(
    r"\bSRM\b(?!\s+KTR)|\[other company\](?:'s)?\s+(?:test|prep|is\b|recruiter)"
    r"|(?:prep for|focus on|switch to)\s+\[other company\]|\[other company\]\s+tell\b|\baptitude\b",
    re.I,
)
ABOUT_THIS_KATA = re.compile(r"CGPA|prompts/|redact|job-search details|CLAUDE\.md", re.I)
SENTENCE_END = re.compile(r"(?:(?<=[.!?])|(?<=[.!?]\*\*))\s+")


def drop_personal_plans(text: str) -> str:
    lines = []
    for line in text.split("\n"):
        prefix, body = re.match(r"(\s*(?:[-*]|\d+\.)?\s*)(.*)", line).groups()
        kept, changed = [], False
        for sentence in SENTENCE_END.split(body):
            if PLANS.search(sentence) and not ABOUT_THIS_KATA.search(sentence):
                changed = True
                if not kept or kept[-1] != PLANS_NOTE:
                    kept.append(PLANS_NOTE)
            else:
                kept.append(sentence)
        lines.append(prefix + " ".join(kept) if changed else line)
    return "\n".join(lines)


def redact(value, personal_plans: bool = False):
    """Redact every string inside a parsed record, so the JSON stays valid."""
    if isinstance(value, dict):
        return {redact(k, personal_plans): redact(v, personal_plans) for k, v in value.items()}  # keys too: AskUserQuestion answers are keyed by the question
    if isinstance(value, list):
        return [redact(v, personal_plans) for v in value]
    if not isinstance(value, str) or BASE64.fullmatch(value):  # leave screenshots intact
        return value
    value = EMAIL.sub(lambda m: m[0] if SAFE_EMAIL.search(m[0]) else "[email redacted]", value)
    for pattern, replacement in REDACTIONS:
        value = pattern.sub(replacement, value)
    value = OTHER_COMPANY_ANY_CASE.sub("[other company]", value)  # Hardik's lowercase mentions
    return drop_personal_plans(value) if personal_plans else value


def human_text(record: dict) -> str | None:
    if record.get("type") != "user" or record.get("isMeta") or record.get("isSidechain"):
        return None
    content = record["message"]["content"]
    if isinstance(content, str):
        return content
    texts = [b.get("text", "") for b in content if b.get("type") == "text"]
    return " ".join(texts) if texts else None


def read(path: Path) -> list[dict]:
    records = []
    with path.open(encoding="utf-8") as f:
        for line in f:
            try:
                records.append(json.loads(line))
            except json.JSONDecodeError:  # a few old lines in the other session are not JSON
                pass
    return records


def other_session_turns(records: list[dict]) -> list[dict]:
    kept, started, skipping = [], False, False
    for r in records:
        if human_text(r) is not None or r.get("isCompactSummary"):
            started = started or r.get("uuid") == FIRST_INCUBYTE_TURN
            skipping = r.get("uuid") in SKIP_TURNS or r["timestamp"] > CHECKED_UNTIL
        if started and not skipping:
            kept.append(r)
    return kept


JOB_SEARCH = re.compile(r"(?<!\w)(?:" + "|".join(_PRIVATE["job search"]["patterns"]) + r")(?!\w)", re.I)


def mentions_job_search(value) -> bool:
    if isinstance(value, dict):
        return any(mentions_job_search(v) for v in value.values())
    if isinstance(value, list):
        return any(mentions_job_search(v) for v in value)
    return isinstance(value, str) and not BASE64.fullmatch(value) and bool(JOB_SEARCH.search(value))


def hide_other_transcript_reads(records: list[dict]) -> list[dict]:
    """Tool calls in the Incubyte session that read the other session's file,
    or copies of it, while picking its Incubyte turns: hide input and output."""
    markers = [OTHER_SESSION.parent.name, *OTHER_TRANSCRIPT_TOOLS, "other-session-incubyte-turns-only", "old-other.jsonl"]
    # Also any tool call whose output shows job-search names (checks of the other session's export).
    job_search = {b.get("tool_use_id")
                  for r in records if r.get("type") == "user" and isinstance(r.get("message", {}).get("content"), list)
                  for b in r["message"]["content"] if b.get("type") == "tool_result" and mentions_job_search(b.get("content"))}
    ids = set()
    for r in records:
        for b in r.get("message", {}).get("content", []) if r.get("type") == "assistant" else []:
            if b.get("type") == "tool_use" and (
                b["id"] in OTHER_TRANSCRIPT_CALLS or b["id"] in job_search or any(m in json.dumps(b["input"]) for m in markers)
            ):
                ids.add(b["id"])
                b["input"] = {"redacted": OTHER_TRANSCRIPT_NOTE}
                for copy in ("wireToolInputs", "serverClassifierRequest"):  # the CLI keeps copies of the input
                    if copy in r:
                        r[copy] = OTHER_TRANSCRIPT_NOTE
    for r in records:
        content = r.get("message", {}).get("content")
        if r.get("type") == "user" and isinstance(content, list):
            for b in content:
                if b.get("type") == "tool_result" and b.get("tool_use_id") in ids:
                    b["content"] = OTHER_TRANSCRIPT_NOTE
            if "toolUseResult" in r and any(b.get("tool_use_id") in ids for b in content if isinstance(b, dict)):
                r["toolUseResult"] = OTHER_TRANSCRIPT_NOTE
    return records


SIGN_IN_NOTE = "[screenshot removed: Google's sign-in page, showing the Google accounts on this computer]"


def without_images(value):
    if isinstance(value, dict):
        return {"type": "text", "text": SIGN_IN_NOTE} if value.get("type") == "image" else {k: without_images(v) for k, v in value.items()}
    if isinstance(value, list):
        return [without_images(v) for v in value]
    return value


def drop_sign_in_screenshots(records: list[dict]) -> list[dict]:
    """Browser screenshots taken while signing up to Render with Google show the account chooser:
    other people's names and email addresses, which text redaction cannot reach inside an image."""
    for r in records:
        if r.get("type") == "user" and "accounts.google.com" in json.dumps(r.get("message", {})):
            r["message"] = without_images(r["message"])
            if "toolUseResult" in r:
                r["toolUseResult"] = without_images(r["toolUseResult"])
    return records


def write(records: list[dict], name: str, personal_plans: bool = False) -> None:
    out = REPO / "prompts" / name
    with out.open("w", encoding="utf-8", newline="\n") as f:
        for r in records:
            if r.get("type") in KEEP_TYPES:
                f.write(json.dumps(redact(r, personal_plans), ensure_ascii=False) + "\n")
    print(f"{out.relative_to(REPO)}: {out.stat().st_size // 1024} KB")


if __name__ == "__main__":
    for path in sorted(project_dir(REPO).glob("*.jsonl")):
        write(drop_sign_in_screenshots(hide_other_transcript_reads(read(path))), f"incubyte-session-{path.stem[:8]}.jsonl")
    write(other_session_turns(read(OTHER_SESSION)), "other-session-incubyte-turns-only.jsonl", personal_plans=True)
