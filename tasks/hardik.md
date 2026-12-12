# Hardik's hands-on tasks

These are real things for Hardik to do while the kata is built. Each one he finishes can be credited honestly in a commit and talked about in the interview. Tick them off as he goes.

## Backend (do today)
- [ ] Read `bookings/service.py` and explain the conditional UPDATE out loud: why `seats >= :n` sits in the WHERE clause, and what 0 rows returned means.
- [ ] Break it on purpose. Replace the UPDATE with a "check in Python, then update" version and run the race test. Watch it fail, then revert.
- [ ] Write a red test yourself: booking a sold-out event gives your own wording (today it says "Only 0 seats available"). Make it pass, update the old message tests, commit.
- [ ] Decide the PUT/seats race fix (a: PUT stops accepting seats_available, or b: reject stale saves), write its red test yourself, then fix.
- [ ] Try the API by hand at `/docs`:
  - register, log in, book, cancel, then cancel again (expect 409);
  - book the started seed event "Ek Ruka Hua Faisla" (expect 409);
  - delete an event that has bookings (expect 409).
  - Note anything that feels wrong.
- [ ] Pick one error message you'd word differently and change it yourself.

## Frontend
- [ ] Choose the final accent colour and fonts after seeing the first screen.
- [ ] Do each design review at 375px and 1280px. Give at least one concrete fix per page ("too cramped", "price should be bigger").
- [ ] Write the empty-state and error copy in your own voice.
- [x] Book the last seat of a nearly sold-out event in two browser tabs and check that only one succeeds. (12 Dec: Hardik ran it with two accounts; it worked as expected.)

## Wrap-up
- [ ] Write the README "My AI Usage" reflection yourself. 3–5 honest sentences: what AI sped up, where you had to correct it, what you'd do differently.
- [ ] Take the screenshots.
- [ ] Redact the chat logs before they go into `prompts/`: CGPA, another company's test date and job-search details only.
- [ ] Read through `git log` once and make sure you can explain every commit.
- [ ] Submit the Google Form yourself.
