# AI chat logs

Raw Claude Code transcripts (JSONL, one record per line), made by `python prompts/export.py`.

| File | What it is |
|---|---|
| `incubyte-session-fef0ed19.jsonl` | The main session that built this repo, whole. |
| `other-session-incubyte-turns-only.jsonl` | A second session I used alongside it for advice on the choices the main session asked me about, plus reviews in Chrome and checks. |

One session also contained unrelated personal job-search conversation; only its Incubyte turns are included, unedited.

What was changed, and nothing else:
- **Redacted:** emails (example addresses kept), phone numbers, my CGPA, another employer's name, local paths, and login tokens.
- **Mixed turns in the second session:** a few planning replies also covered personal plans (another employer's test, the placement portal, college email, test prep). Those sentences read `[redacted: unrelated personal plans]`; the Incubyte sentences around them are unchanged. A sentence that mixed both was redacted whole. The placement portal's name reads `[placement portal]` in both logs.
- **Left out of the second session:** everything before its first Incubyte message, two job-search turns, and its automatic context summary, which was mostly job search.
- **Hidden in the main session:** the input and output of the tool calls that read the second session's file to pick out its Incubyte turns, since that output showed the job-search part.
- **Dropped from both:** the CLI's internal records (request caches, file snapshots, UI state). They repeat the conversation, and in the second session they carried its job-search part.

Screenshots inside the logs are kept as they were.
