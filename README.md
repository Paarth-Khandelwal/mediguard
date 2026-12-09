# MEDIGUARD

NFC medical ID band. First-semester MES project, PES University (guide: Dr. S.V. Satish).
Team: Paarth Khandelwal, Pranav B, Prakhya.

**Live site:** https://paarth-khandelwal.github.io/mediguard/

A patient wears a band or card with an NTAG216 NFC sticker. Anyone who taps it with a phone sees
the patient's name, blood group, **allergies**, conditions, medicines and emergency contact.

## How it works

1. Type a patient into the builder on **any laptop or phone**. The **detailed link** is ready at once: open it, copy it, or write it to a sticker. Nothing to download or upload.
2. Everything (basics, allergy reaction, medicine schedule, hospital stays, doctor, vaccinations) is packed into the link itself, after `#`. That part never leaves the phone, so **no patient data is stored on GitHub or any server**.
3. The sticker's first record is that link. A tap opens `t.html`, which shows the full card, **even offline** on a phone that has opened MEDIGUARD once before.
4. If there is room, the sticker's second record holds the basics as plain text, a backup for NFC reader apps.

## Files

| File | What it is |
|---|---|
| `index.html` | Tag Builder: type a patient's details, get the detailed link, write or read the sticker (Chrome on Android) |
| `t.html` | The card a tapped band (or the detailed link) opens |
| `admin.html` | Team portal: log in with the team password, search every patient (shows "edited by patient"), Edit (opens the builder with that patient loaded), Card, Menu check, New patient |
| `login.html` | Patient portal: log in with Record ID + 6-digit PIN (set by the team when saving), edit your own details, open the menu check and your card. 5 wrong PINs lock that ID for 15 minutes |
| `api/patient.js`, `api/_db.js` | Patient records (team password or patient PIN; 10 wrong team passwords from one address lock it for 15 minutes) |
| `tests/api.test.mjs` | Server tests with stand-in database and Google: `npm test` |
| `menu.html` + `api/menu.js` | Menu check: photo of a restaurant menu → each dish marked Avoid / Check with staff / No known risk for that patient (Google Gemini free tier; only the photo and the allergies, conditions and medicines are sent; 20 checks per patient per day) |
| `sw.js` | Saves the app on the phone so the card opens with no internet |
| `manifest.json`, `icon-*.png` | Lets the site be installed on the home screen like an app |
| `test.html` | Open it to check every field reaches the tapped card (should say "All tests passed") |
| `ravi-kumar-sample.html`, `meera-shah-sample.html` | Old separate profile pages, no longer used |

Plain HTML, CSS and JavaScript. No build step, no libraries.

## Write a band

1. On an Android phone, turn on NFC and open the live site in **Chrome**.
2. Fill in the patient (or tap **Sample: Ravi**), then tap **Write to tag** and hold the sticker on the back of the phone.
3. Other phones: copy the link and the text into the NFC Tools app (link first, then text).

## Privacy

Patient details are never stored in this repository: they live only in the link and on the sticker.
Anyone who has a patient's link (or taps their band) can read it, so never put Aadhaar, policy or bank numbers in it.

## Limits

- A phone that has never opened MEDIGUARD and has no internet can't open the card. Only an NFC reader app shows the link or the backup text.
- Everything must fit in the sticker's 888 bytes, about 500–600 letters of details after the basics. The builder's byte meter shows what is left and blocks writing when it's too long.
- After an upload, GitHub can take up to about 10 minutes to serve the new version.
