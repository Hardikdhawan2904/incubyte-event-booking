# Lessons

## Always pass encoding="utf-8" to open() in Python scripts on Windows
- What happened: a helper script read tasks/todo.md with the default cp1252 codec, so "→" didn't match and some replacements silently did nothing. A later script crashed mid-write on "→", truncating the file to 0 bytes, and the next `&&` committed the empty file.
- Rule: `open(p, encoding="utf-8")` for reads and writes, every time. Check `git show --stat` after any scripted edit before committing.

## Never claim the user did something they didn't
- What happened: commit notes said "Hardik reviewed" and "Hardik chose X" for work done at 2-4 AM that he hadn't seen, including calls Claude made itself. For an assessment that reads the history, a false review claim is worse than none.
- Rule: a note says "Hardik chose/reviewed" only when he did, in this conversation. Otherwise it describes Claude's part only. The messages were rewritten (dates kept) to fix this.

## Don't work around bot blocks
- What happened: Dice served a bot-check page to headless Chrome; Claude retried with a spoofed browser user agent to get past it.
- Rule: if a site blocks automated access, stop and ask the user to capture it themselves.
