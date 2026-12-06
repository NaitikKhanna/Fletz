# Project memory

## Product intent & audience

- Freight/haulage quoting tool: calculator producing quotes from per-truck rates, plus management of those rates and app settings.
- Single-user, small-business oriented (company name/logo personalization suggests an owner-operator or small fleet).

## Brand personality & voice

- Domain language: "rates", "quotes", "truck types", "extra charges" — practical, business-tool tone.
- Helper copy is short and explanatory (e.g., "These rates are used to calculate your quotes.", GST note: "Set to 5 or 18 if you charge GST").

## Visual design & UX direction

- Vite + React app; header shows user-set company name (placeholder "Fletz" replaced when provided).
- Three-tab structure: Calculator / My Rates / Settings — top tab bar on desktop, bottom navigation bar on mobile.
- "My Rates": per-truck table (rate per km, truck rent), shared inputs (rate per cubic meter, driver charge, margin %, minimum price, GST %), Save + Reset to default buttons, explanatory line at top. New settings live at the bottom of the page.
- "Settings": light/dark mode toggle, company name field, logo upload with change/remove.
- Calculator has an "Extra charges (optional)" section (Toll, Loading & unloading, Waiting charge) after the volume display.
- Quote card header now shows company logo + name (from Settings, when set) and today's date; falls back to just "Quote" if no company name set.
- Breakdown/quote card pattern: each charge > 0 gets its own line; omit zero-value extras; GST line only when > 0.
- "Minimum price applied" small note on the price card when the floor kicks in.
- Dark mode is app-wide via Tailwind; keep existing design language — no redesigns when restructuring.
- User prefers simple, dedicated pages over burying settings in tabs/sections; navigation-first IA.
- Calculator UX: after "Calculate price", smooth-scroll to the result with a brief orange-ring highlight (~2s); mobile sticky dark price bar above the tab bar shows total + Share button. Feedback should draw the eye to results.
- Quote model is shared across breakdown, quote card, and share text so they stay consistent — company name/date included in both card and shared text.

## Decisions, constraints & rationale

- Pricing data lives in "My Rates"; Settings limited to app preferences — separation of pricing vs. app config.
- All settings, rates, and extras persist in localStorage; rate saves propagate immediately to calculator quotes.
- Calculation order fixed: distance×km-rate + volume×m³-rate + truck rent + driver charge + toll + loading/unloading + waiting → then margin % → then minimum price floor → then GST % on top. Minimum price applies before GST so GST is charged on the final base.
- Shared/copied quote text begins with company name and date line; Share, WhatsApp, and Copy all render from the same quote text model (now including branding/date).
- Company name/logo/date flow from App into QuoteCard as optional props.
- No new UI/icon packages (per .bolt/prompt); lucide-react icons, `@/` alias, Tailwind classes, JSX.
- User asks for tightly scoped changes ("don't change anything else") — respect existing design and avoid collateral edits.

## Open questions & assumptions

- Margin % semantics (added vs. multiplied) carried over unchanged — not re-verified.
- GST applied on top of the post-margin (and post-floor) amount; pre-floor vs. post-floor GST base not explicitly confirmed — current order follows the user's stated sequence.
- Minimum price comparison happens after margin but before GST — assumed interpretation.
- Logo upload is local-only (browser storage); no backend for assets.
- Shared quote text format (labels/currency, now with name/date header) not confirmed with user; WhatsApp button exists alongside Share/Copy.
- Whether the date should be the quote-generation date (today) vs. a user-editable quote date — currently fixed to today's date.