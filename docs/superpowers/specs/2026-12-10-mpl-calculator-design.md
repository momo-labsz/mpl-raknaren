# Mpl calculator — design

*Short design, 2026-12-10. Status: built; the updates below change it.*

> **Update 2026-12-10:** Täckdagar is a store setting (how many days of sales the Mpl covers),
> not the delivery time. The input is now **Leveransdagar** (days until the delivery is on the
> shelf, default 2). The Mpl is typed directly into Parameterkontroll; UPPD TD works out
> Täckdagar from it. Wherever this document says Täckdagar below, read Leveransdagar.

> **Update 2 (2026-12-10), supersedes the calculation below:** Mpl = minimum presentation
> lager. The store system orders in time, so the delivery arrives while the Mpl is still on
> the shelf; it orders Hyllstorlek − Mpl rounded up to whole packs. Inputs are only Förp.St,
> Hyllstorlek (or faces × djup), Faces and optional current Mpl. Rule: Mpl + delivery ≤
> Hyllstorlek (exact when the gap is whole packs) and Mpl ≥ Faces; recommend the lowest.
> Nuggets (8 / 18 / 3) → Mpl 10. Snitt/dag, Täckdagar and Leveransdagar are not used.

> **Update 3 (2026-12-10), sales added at the store manager's request** ("if we sell more than
> 3 a day, the Mpl must be higher than 3"): **Snitt/dag** is an input again. The Mpl must cover
> at least one day's sales, so the minimum is `max(Faces, ceil(Snitt/dag))`. The rule is
> otherwise unchanged: recommend the lowest `Mpl = Hyllstorlek − k × Förp.St` (k ≥ 1) that is at
> or above the minimum, and list the others. The card adds "Mpl räcker ca X dagar" (Mpl ÷
> Snitt/dag). When none works, it says which minimum blocks it (sales or faces) and gives the
> fix: Hyllstorlek = minimum + Förp.St, or Förp.St = Hyllstorlek − minimum when that is smaller
> than the pack. Examples: nuggets 1,8 / 8 / 18 / 3 → Mpl 10 (lasts ca 5,6 days);
> 3,5 / 15 / 18 / 2 → none works (needs at least 4; Hyllstorlek 19 or Förp.St 14 would);
> 12 / 10 / 30 / 3 → Mpl 20. Täckdagar and Leveransdagar are still not used.

## Why

In the store, the auto order refills a product when its stock drops to the
**Mpl**. It orders the gap up to **Hyllstorlek** (shelf size), **rounded up to
whole packs**. When the Mpl is set badly, more arrives than fits, and the extra
has to sit **above the shelf**. The app helps pick an Mpl so every delivery
fits on the shelf, without the shelf running empty while waiting for it.

The owner tries it on their own phone first, then shows the team. The store
manager has said yes.

## Goals

- Type in a product's numbers and get a **recommended Mpl** in seconds.
- **Never recommend an Mpl that leads to overstock.**
- Show *why*: packs per order, how much is left on the shelf when the delivery
  comes, and how full the shelf is after it.
- Compare with the **Mpl the product has now**, so it's easy to see if it should change.
- Looks good and is easy to use one-handed on a phone. Works offline.

## Non-goals (v1)

- No connection to the store's system, and no barcode scanning: all numbers are typed in by hand.
- No accounts, no saved product list, no history. *(Can come later.)*
- Not an APK or a Play Store app (could be wrapped into one later).

## Anti-goals

- Recommending an Mpl that overstocks: the app's whole job is to stop that.
- Looking like the store's official app: no store logos, names or colours.
- A cluttered screen full of numbers you have to figure out.

## Inputs (Swedish labels, the same words as on Parameterkontroll)

| Field | Example | Notes |
|---|---|---|
| Snitt/dag | 1,8 | decimal comma or point both accepted |
| Täckdagar | 3 | days until the delivery is on the shelf |
| Förp.St | 8 | pack size |
| Hyllstorlek | 18 | or switch to **faces × djup** (depth) and it's calculated |
| Faces | 3 | used for "at least one per face" |
| Nuvarande Mpl | 6 | optional, for comparing |

## Calculation

Sold while waiting for the delivery: `sold = Snitt/dag × Täckdagar`.

For every possible Mpl `m` from 0 to Hyllstorlek − 1:

- `packs = ceil((Hyllstorlek − m) / Förp.St)`
- `before = m − sold`: on the shelf when the delivery arrives
- `after = max(0, before) + packs × Förp.St`: on the shelf right after the delivery (a shelf that ran empty counts as 0, not negative)

Rules:

1. **Hard rule:** a full delivery must fit even if **nothing sells** while waiting: `Mpl + packs × Förp.St ≤ Hyllstorlek`. Every Mpl that breaks it is out. *(Changed 2026-12-10 after the owner's test: counting on sales to make room let the app suggest Mpl 17 on a shelf of 18.)*
2. It must also leave at least one per face before the delivery (`before ≥ Faces`).
3. Usually several Mpls pass both. Recommend the **lowest** one that does, because
   it has the most room for slow days: when less sells than usual, more is
   left when the delivery comes. A higher Mpl gives the same order size,
   just a fuller shelf, and more risk of going over. That fits the
   overstock-first priority. Also show **the whole range that works** so a
   fuller-shelf choice is still visible.
4. If one passes rule 1 but not "one per face", recommend it **with a warning**
   that the shelf may run low before the delivery.
5. If none pass rule 1, say so plainly and show what would fix it (a smaller
   pack or a bigger shelf).

Checked against the real example (nuggets: 1,8 / 3 / 8 / 18 / 3 faces):
Mpl 6 orders 2 packs (16); in a slow week 6 + 16 = 22 would not fit. The app recommends
**Mpl 10**: 1 pack, 10 + 8 = 18 fits even if nothing sells, and on average 4,6 are left
before the delivery (more than 3 faces), 12,6 after.

*Simplification:* the app assumes the order is placed when stock is exactly
at the Mpl, and that it sells at the average rate. Real days vary (4 sold on
one Monday). The "one per face" margin is the buffer for that.

## Approaches

- **A. Web app added to the home screen (chosen).** One small page, works offline
  with its own icon, and showing colleagues is just sending a link (works on
  iPhones too). Quick to build and change.
- **B. Native Android app (Kotlin APK).** A "real" app that could go to the Play Store,
  but slower to build and update, needs sideloading, and is Android-only.

The owner picked **A**.

## Look (Claude's call; change anything)

- One screen: input boxes at the top, a **big result card** below it that updates
  as you type. No "calculate" button needed.
- Result card: big recommended Mpl, then three plain lines (packs per order,
  left before delivery, after delivery), plus a small shelf bar showing how full it gets.
- Comparison line if Nuvarande Mpl is filled in, e.g. *"Mpl 6 → shelf nearly
  empty before delivery"*.
- Clean, calm colours, large touch targets, number keypad on every field,
  follows the phone's light/dark mode.
- Working name **"Mpl-räknaren"**, can be changed.

## Left to the builder

- Exact visual style, icon, and colours (within the above).
- Hosting: needs to be online once so the phone can install it (e.g. GitHub
  Pages). This gets set up together with the owner when it's ready.
