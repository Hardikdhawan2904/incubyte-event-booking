# Hardik's hands-on tasks

These are real things for Hardik to do while the kata is built. Each one he finishes can be credited honestly in a commit and talked about in the interview. Tick them off as he goes.

## Backend (do today)
- [ ] Read `bookings/service.py` and explain the conditional UPDATE out loud: why `seats >= :n` sits in the WHERE clause, and what 0 rows returned means.
- [ ] Break it on purpose. Replace the UPDATE with a "check in Python, then update" version and run the race test. Watch it fail, then revert.
- [ ] Write one test yourself, red first. Suggestion: "booking 0 tickets returns 422 and seats are unchanged". Make it pass, then commit it as your own (still add the co-author line if AI helped).
- [ ] Write one business-rule test yourself, e.g. "an admin can't update an event to a code another event already uses".
- [ ] Try the API by hand at `/docs`:
  - register, log in, book, cancel, then cancel again (expect 409);
  - book a past event (expect 400);
  - delete an event that has bookings (expect 409).
  - Note anything that feels wrong.
- [ ] Pick one error message you'd word differently and change it yourself.

## Frontend
- [ ] Choose the final accent colour and fonts after seeing the first screen.
- [ ] Do each design review at 375px and 1280px. Give at least one concrete fix per page ("too cramped", "price should be bigger").
- [ ] Write the empty-state and error copy in your own voice.
- [ ] Book the last seat of a nearly sold-out event in two browser tabs and check that only one succeeds.

## Wrap-up
- [ ] Write the README "My AI Usage" reflection yourself. 3–5 honest sentences: what AI sped up, where you had to correct it, what you'd do differently.
- [ ] Take the screenshots.
- [ ] Redact the chat logs before they go into `prompts/`: CGPA, EY date and job-search details only.
- [ ] Read through `git log` once and make sure you can explain every commit.
- [ ] Submit the Google Form yourself.
