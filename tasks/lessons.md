# Lessons

## Always pass encoding="utf-8" to open() in Python scripts on Windows
- What happened: a helper script read tasks/todo.md with the default cp1252 codec, so "→" didn't match and some replacements silently did nothing. A later script crashed mid-write on "→", truncating the file to 0 bytes, and the next `&&` committed the empty file.
- Rule: `open(p, encoding="utf-8")` for reads and writes, every time. Check `git show --stat` after any scripted edit before committing.
