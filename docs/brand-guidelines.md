# MEDIGUARD brand guide

One page to keep every screen, slide and poster looking and sounding the same.

## Message

- **Tagline:** A battery-free NFC medical ID band.
- **In one sentence:** One tap with a phone shows the details that matter in an emergency.
- **Three points to repeat:** no battery, no app to install, the basics work without internet.

Never promise more than it does. MEDIGUARD shows information; it does not diagnose, treat or replace a doctor. The menu check is "a guide, not a guarantee".

## Name and words

| Write | Not |
|---|---|
| MEDIGUARD | MediGuard, Medi Guard |
| band (what the patient wears) | wristband, bracelet |
| sticker or tag (the NFC chip inside the band) | chip, sensor |
| emergency card (the page a tap opens) | profile, ID page |
| admin | team, staff |
| patient | user, client |
| Record ID, PIN | code, password |

## Voice

Calm, plain and direct. Short sentences that a worried person can follow.

- Say what happened and what to do next: "No connection. Check your internet and try again."
- Use everyday words: "Works without internet", not "offline-first".
- No jokes, no exclamation marks and no fear in medical text.

## Colours

The working pages use the variables in [`theme.css`](../theme.css). Use those names in code, not the hex values.

| Use | Variable | Dark | Light |
|---|---|---|---|
| Page background | `--window` | `#17181b` | `#eceef2` |
| Panels | `--surface` | `#1e2024` | `#ffffff` |
| Main text | `--text` | `#f2f3f5` | `#15171a` |
| Main button, Avoid, errors | `--accent` | `#ff9494` | `#b92222` |
| Check with staff | `--warn` | `#f3c27a` | `#7d4a00` |
| No known risk, saved | `--good` | `#7fd6a8` | `#0f6b40` |

The emergency card is always light and has its own fixed colours:

| Use | Colour |
|---|---|
| MEDIGUARD red (card header, icon) | `#d42b2b` |
| Allergy box | `#fdecec` with `#a11f1f` headings |
| Call button only | `#127a4a` |

Colour never carries the meaning alone: Avoid, Check with staff and No known risk are always written out. Text contrast is at least 4.5:1.

## Type

The device's own font, so pages open fast and offline: Segoe UI on Windows, the system font elsewhere. Body text is 16 px (14 px on the denser admin page), labels are 14 px, and nothing is under 12 px.

## Icon

A white shield with a heartbeat on MEDIGUARD red. Never use a plain cross: the red cross and the white-on-red cross are protected emblems.

Use [`icon-512.png`](../icon-512.png) as it is: no stretching, recolouring or effects. Keep it at 22 px or larger, with the name beside it.

## Pictures

Real screenshots with made-up patients only. Never show a real person's medical details.
