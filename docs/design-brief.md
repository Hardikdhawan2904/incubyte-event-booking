# Frontend design brief

The frontend must not look or read as AI-generated. Follow every rule here.

## Banned (the generic AI look)
- Purple or blue gradients, frosted glass panels, glowing blobs, sparkle emoji
- Inter or another system font everywhere; every card `rounded-2xl shadow-lg` with the same padding
- A big hero ("Discover Amazing Events"), decorative icons on everything, three feature cards
- Grey-on-white minimalism with no personality

## Concept
An old-school box office meets a gig poster. Events look like printed tickets.

## Typography
- Display: "Bricolage Grotesque" (or "Space Grotesk"), big and tight, for event names and headings
- Huge condensed UPPERCASE (Dice-style) only for page titles and the event name in the book/detail modal; ticket cards use the display face at normal case
- Body: "IBM Plex Sans"; numbers (prices, seats, dates, codes) in "IBM Plex Mono"
- Strong contrast: event name 28-32px; metadata 13px mono, uppercase, letter-spaced

## Colour (no gradients)
- Paper background `#F4EFE6`, ink text `#1A1A1A`, one accent: signal red `#E63B2E`
- Category = a solid strip on the ticket's left edge:
  concert `#E63B2E`, conference `#2D5BFF`, sports `#1F8A4C`, theatre `#8A3FFC`
- Sold out = a diagonal rubber-stamp "SOLD OUT" over the card; past events greyed out

## Event card = a ticket
- A perforated divider (dashed border + two half-circle notches) splits the main part from the stub
- Main part: name, venue, date in big mono ("SAT 20 DEC · 19:30")
- Stub: price, seats left, event code, the Book button
- 1px ink borders, sharp corners (`rounded-sm` at most), no drop shadows
- Exception: buttons are solid black pills (Hardik's Dice pick). Tickets stay sharp; buttons are pills
- Listing price reads "₹2,499" (one price per event, so no "From"; found in a browser review); labels like SOLD OUT / FEW LEFT are small letter-spaced uppercase (District)

## Layout
- No hero. Top bar: wordmark ("BOXOFFICE"), search, filters as a horizontal strip
- Events in a dense 2-3 column grid; filters are compact chips, not a sidebar
- My Bookings = a list of torn-off stubs: CONFIRMED in ink, CANCELLED struck through. Each row uses Luma's rhythm: date small and muted on top, then title, then venue
- Admin = a plain, dense table with row actions; tool-like, not pretty
- Mobile: the ticket stacks vertically with the stub at the bottom

## Interaction
- Book modal: a −/+ stepper with the live total "2 × ₹4,500 = ₹9,000" in mono
- Successful booking: the stub "tears off" (short CSS transform), then a toast
- Hover: the card lifts 2px; no glow. Respect `prefers-reduced-motion`
- Search updates as you type (debounced); filters live in the URL so Back works
- A logged-out user who taps Book goes to login, then back to that same event
- After booking: show the seat count dropping and a "View your tickets" link
- Confirm destructive actions and say exactly what happens: "Cancel 2 tickets for PyCon? ₹3,600 refund."
- Full keyboard support, visible focus rings, modals close with Esc

## Copy is design
- Buttons say what they do: "Book 2 tickets · ₹4,998", not "Submit"
- Dates in Indian style: "Fri, 11 Dec, 8:00 PM"; rupees with Indian grouping (₹1,20,000)
- Errors say what to do: "Only 3 seats left. Pick 3 or fewer.", not "Invalid request"
- Page titles: "What's on", "Your tickets", "Box office (admin)"
- Empty states in a human voice: "Nothing on this week. Try a wider date range."

## Every state, not just the happy path
Loading, empty, error, success, sold out, started, cancelled, logged out: design each one on each screen.

## Consistency
- One spacing scale: 4 / 8 / 16 / 24 / 40
- At most three text sizes per screen; everything on a grid

## Rules
- No emoji; icons only where they carry meaning; no gradients; no glass
- Load the two Google Fonts; everything else is Tailwind utilities + a small theme in the Tailwind config

## Seed data (realistic, 12-15 events)
Examples:
- "Prateek Kuhad: Silhouettes Tour" · JLN Indoor Stadium, Delhi · Concert · ₹2,499
- "PyCon India 2026" · NIMHANS Convention Centre, Bengaluru · Conference · ₹1,800
- "Mumbai Indians vs CSK" · Wankhede Stadium · Sports · ₹1,200
- "Ghashiram Kotwal" · Prithvi Theatre, Mumbai · Theatre · ₹600

Mix of prices, a couple nearly sold out, one sold out, one already started. Never "Event 1, Venue A, ₹100".

## Code must not read as AI-written
- No comments that restate the code (`// handle submit`); comment only on *why*
- Domain names (`bookTickets`, `seatsLeft`, `canCancel`), never `handleData` / `processItem`
- Commit messages in Hardik's voice, with a short line on what he did and what the AI did

## Process: screenshot self-review (at least 2 rounds per page)
After building each page, open it in the browser and take screenshots at 375px and 1280px. Critique them like a senior product designer: alignment, spacing rhythm, hierarchy, contrast, awkward wraps, empty/error states. Fix what you find, then show Hardik before/after.

## Hardik's part
- Before the frontend starts: 2-3 reference sites (e.g. District, BookMyShow's newer pages, Luma, Dice.fm), with screenshots of the parts he likes, saved in `docs/references/`
- At each review round: one honest reaction ("too cramped", "the stub looks fake"), and the session fixes it
