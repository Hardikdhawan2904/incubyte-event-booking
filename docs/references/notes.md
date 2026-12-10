# Design references: what we borrow, what we don't

## Hardik's picks (these win over everything below)
- **Dice:** huge condensed uppercase type, but **only** for page titles and the event name in the book/detail modal. Black pill buttons. "From ₹X" under each listing. No giant hero, no mascot.
- **Luma:** the 3-line rhythm with the date small and muted on top, then title, then venue. Used for **My Bookings rows**. No dark theme: we stay on paper/ink.
- **District:** "₹1,179 onwards" style pricing, "Fri, 11 Dec, 8:00 PM" dates, small letter-spaced uppercase labels ("NEXT UP", "SOLD OUT", "FEW LEFT"). No 3D clay icons, no carousels.

The notes below are Claude's first-pass analysis of the screenshots; where they disagree with the picks above, the picks win.

Captured 11 Dec 2026 with headless Chrome at 1280px and 375px. The screenshots
(`*.png`) are kept locally only: they are other companies' pages, so they are not committed.

## Luma (lu.ma/discover): cleanliness
**Borrow**
- The event row as a pattern: date/time on its own line above the title, then venue in a quieter tone. Three lines, instantly scannable.
- Relative dates where they help ("Tomorrow, 7:00 AM") and absolute dates otherwise.
- A narrow content column with generous, *consistent* vertical rhythm between sections; nothing fights for attention.
- Restraint: one weight for titles, one muted colour for metadata.

**Don't borrow**
- Dark gradient background, icon-per-category tiles, "Discover Events" heading: exactly the generic look the brief bans.

## Dice (dice.fm): bold poster feel
**Borrow**
- Huge, condensed, all-caps display type ("WELCOME TO THE ALTERNATIVE") set tight: our event names and page titles get this confidence (Bricolage Grotesque, tight tracking).
- Pure black/white contrast with near-zero decoration; buttons are solid black pills with small uppercase labels.
- Upfront pricing in the listing itself ("From €28.84"): we show the full price on the stub, never hidden behind a click.
- Plain copy in a human voice ("DICE makes going out easy.").

**Don't borrow**
- The poster *images*: we have no artwork, so the ticket's typography and category strip do the poster's job.
- Black pill buttons: our corners stay sharp (`rounded-sm` at most) to match printed tickets.

## District (district.in/events): Indian ticketing context
**Borrow**
- Rupee pricing conventions: "₹50 onwards", "₹1179 onwards". We format with Indian digit grouping (₹4,500, ₹1,20,000).
- Indian date style "Fri, 11 Dec, 8:00 PM", day before month.
- The "NEXT UP" mini-label: small uppercase letter-spaced label above the value. This is our 13px mono metadata style.
- A clear, dark "Book tickets" primary action with the price right next to it.

**Don't borrow**
- 3D-rendered category icons, pastel gradient tiles and the big carousel hero: decorative and generic.
- Purple accent: our single accent is signal red.

## Net effect on our design
Dice's type confidence + Luma's calm rhythm + District's Indian price/date conventions,
all inside the printed-ticket concept from `docs/design-brief.md`.
