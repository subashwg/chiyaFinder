# ChiyaFinder: design decisions

## Subject, audience, job

- **Subject:** chiya pasal, the roadside tea shops and stalls of Nepal. Tea comes in a small glass, the kettle sits on a flame, the shop front is a tin shutter with a hand-painted sign.
- **Audience:** someone on foot or on a bike who wants tea in the next ten minutes, usually on a phone, often in sun glare, sometimes on a weak connection.
- **Primary job:** see which shops are closest, pick one, and be handed to the maps app with directions. Everything else is secondary.

## Design review: what changed from the first plan

First plan (rejected): warm cream background, brown/terracotta accent, high-contrast serif, rounded white cards. That is the look any "tea" prompt produces, and it says nothing about *this* place.

Revised plan, taken from the street rather than the product category:

| Decision | Replaced | Because |
| --- | --- | --- |
| Cool pale "steam" background and shutter-blue ink | cream + brown | Painted tin shutters and Himalayan sky are what a chiya pasal actually looks like from the road. Brown stays only inside the tea itself. |
| Marigold as the single loud colour | terracotta | Marigold is the flower on every Nepali doorway and the colour of the number plates on shop fronts. It marks the two things users act on: distance and directions. |
| Shop rows built around an enamel "distance plate" | identical rounded cards | Distance is the main decision factor, so it gets the strongest visual position, like a house-number plate. Rows are separated by space and a dashed rule, not boxed. |
| Rozha One for display text (Latin and Devanagari) | default serif | A fat-face with signboard weight. The Devanagari sibling means the wordmark चिया is set in the same typeface, not substituted. |
| Rating shown as a tea glass that fills | five stars | Same data, specific to the subject. The glass is also the placeholder when a shop has no photo. |

## Tokens

### Colour

| Token | Hex | Role |
| --- | --- | --- |
| `steam` | `#E8EEEC` | Page background |
| `chalk` | `#F7F9F8` | Raised surfaces (sheet, inputs) |
| `ink` | `#14304F` | Text, borders, map pins (shutter blue) |
| `ink-soft` | `#3E566E` | Secondary text (6.3:1 on steam) |
| `marigold` | `#F4A300` | Distance plate, primary action, selected pin. Ink on marigold is 6.4:1 |
| `chai` | `#B98652` | Milk-tea fill inside the glass glyph only |
| `open` / `closed` | `#1E6B3A` / `#9E2F2A` | Status text, always paired with a word, never colour alone |

### Type

- **Display:** Rozha One, used for the wordmark, shop names and the distance plate numerals.
- **Body:** Mukta (Latin and Devanagari), weights 400 to 700.
- **Scale:** 12 / 14 / 16 / 20 / 26 / 40. Body line-height 1.5, display 1.15. Measure under 60 characters in the detail view.
- All text left-aligned. Sentence case. No all-caps labels, no tracked-out eyebrows.

### Layout

```
Desktop (>= 768px)                    Mobile (< 768px)
+---------------+------------------+  +--------------------------+
| wordmark      |                  |  | wordmark + search (float)|
| search        |                  |  |                          |
| filters       |       MAP        |  |           MAP            |
|---------------|                  |  |                          |
| [plate] Shop  |                  |  |==== handle ==============|
| [plate] Shop  |                  |  | filters                  |
| [plate] Shop  |                  |  | [plate] Shop             |
+---------------+------------------+  +--------------------------+
```

- **Layout & controls:** The list and detail view share the left panel on desktop. On mobile the list lives in a three-position bottom sheet (peek, half, full) over the Leaflet OpenStreetMap view (with SVG schematic fallback). When location is off, an **Area** dropdown filters by CMS neighbourhoods.
- **Detail actions:** Primary marigold **Get directions** button built from coordinates, plus a secondary ink-bordered **View on Google Maps** button shown only when `googleMapsLink` exists.
- **Adaptive controls:** When every shop has `rating: null`, the Rating filter and "Top rated" sort are hidden instead of showing empty controls.

### Radius and shape

Two radii only: 4px for plates and tags (enamel), 16px for the sheet and inputs. Chips are pills. No shadows except one soft lift under the sheet.

### Motion

- One orchestrated moment: steam rises from the glass in the header once on load.
- Everything else answers an action: the sheet follows the finger, the selected pin grows, the detail panel slides in from the side it came from.
- `prefers-reduced-motion` removes the steam and all transitions.

## Memorable thing

The **distance plate**: a marigold, ink-bordered, slightly squared plate holding the distance in Rozha One. The list is readable as a column of plates before any text is read. Everything else stays quiet so it carries the page.

## Accessibility floor

- WCAG AA contrast for all text. Status is never conveyed by colour alone.
- Visible two-tone focus ring (ink with a chalk gap) on every interactive element.
- Native `button`, `a`, `input`, `fieldset` semantics. The sheet handle is a button with `aria-expanded`.
- Map pins are real buttons with names, so the list and the map are equally operable by keyboard.
- Touch targets at least 44px.

## Copy rules

- Name things by what the person does: "Get directions", "View on Google Maps", "Use my location", "Browse Kathmandu instead".
- Errors say what happened and what to do next, with no apology.
- Empty states invite the next action (widen the distance, clear filters).
- The same action keeps the same name everywhere ("Get directions" in the row, the detail view and the tests).
