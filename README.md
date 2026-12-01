# MEDIGUARD

NFC medical ID band. First-semester MES project, PES University (guide: Dr. S.V. Satish).
Team: Paarth Khandelwal, Pranav B, Prakhya.

**Live site:** https://paarth-khandelwal.github.io/mediguard/

A patient wears a band or card with an NTAG216 NFC sticker. Anyone who taps it with a phone sees
the patient's name, blood group, **allergies**, conditions, medicines and emergency contact.

## How a tap works

1. The sticker's first record is a link to `t.html`. The patient's basics are packed into the link itself (after `#`).
2. **Offline:** the card shows the basics straight from the link. This needs the phone to have opened MEDIGUARD once before.
3. **Online:** the card checks the patient's full profile page and switches to it (allergy reactions, medicine schedule, past hospital stays, doctor, vaccinations).
4. The sticker's second record is the same basics as plain text, a backup for NFC reader apps.

## Files

| File | What it is |
|---|---|
| `index.html` | Tag Builder: type a patient's details, write or read the sticker (Chrome on Android), make the profile page |
| `t.html` | The card a tapped band opens |
| `sw.js` | Saves the app on the phone so the card opens with no internet |
| `manifest.json`, `icon-*.png` | Lets the site be installed on the home screen like an app |
| `ravi-kumar-sample.html`, `meera-shah-sample.html` | Detailed profile pages for the two made-up sample patients |
| `test.html` | Open it to check every field reaches the tapped card (should say "All tests passed") |

Plain HTML, CSS and JavaScript. No build step, no libraries.

## Write a band

1. On an Android phone, turn on NFC and open the live site in **Chrome**.
2. Fill in the patient (or tap **Sample: Ravi**), then tap **Write to tag** and hold the sticker on the back of the phone.
3. Other phones: copy the link and the text into the NFC Tools app (link first, then text).

## Privacy

This repository is **public**: anyone can see every file in it.
**Use made-up patients only.** Real patients would need private hosting.

## Limits

- A phone that has never opened MEDIGUARD and has no internet can't open the card. Only an NFC reader app shows the backup text.
- The whole tag (link + text) must fit in 888 bytes. The builder's byte meter shows this.
- After an upload, GitHub can take up to about 10 minutes to serve the new version.
