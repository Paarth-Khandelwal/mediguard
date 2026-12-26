<div align="center">

<img src="icon-192.png" alt="MEDIGUARD logo" width="88">

# MEDIGUARD

**A battery-free NFC medical ID band.<br>One tap with a phone shows the details that matter in an emergency.**

[![Live demo](https://img.shields.io/badge/Live_demo-open-d42b2b?style=flat-square)](https://mediguard-inky.vercel.app)
![NFC tag: NTAG216](https://img.shields.io/badge/NFC-NTAG216-0b5cad?style=flat-square)
![JavaScript](https://img.shields.io/badge/JavaScript-no_framework-f7df1e?style=flat-square&logo=javascript&logoColor=black)
![Hosted on Vercel](https://img.shields.io/badge/Hosted_on-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)
![AI: Google Gemini](https://img.shields.io/badge/AI-Google_Gemini-4a4fb5?style=flat-square&logo=googlegemini&logoColor=white)

[Demo](#demo) · [Features](#features) · [Architecture](#architecture) · [Menu check](#menu-check) · [Getting started](#getting-started) · [Privacy](#privacy-and-security)

</div>

## Overview

When someone collapses and can't speak, the people helping need answers fast. Is there an allergy? A condition like asthma or diabetes? Who should be called?

MEDIGUARD puts those answers on a band with a small NFC sticker. Anyone can tap it with a phone, with no app to install and no login. The patient's emergency card opens in the browser, with allergies in red and a button that calls the family.

## Demo

<p align="center"><a href="https://mediguard-inky.vercel.app"><img src="docs/home.png" alt="MEDIGUARD home page with a sample emergency card on a phone" width="720"></a></p>

| Tag Builder | Emergency card | Menu check |
|:---:|:---:|:---:|
| <img src="docs/builder.png" alt="Tag Builder with a sample patient and a phone preview of the card" width="420"> | <img src="docs/card.png" alt="Emergency card showing blood group, allergies and a Call button" width="220"> | <img src="docs/menu-check.png" alt="Menu check results with All, Red, Yellow and Green filter buttons" width="220"> |
| Type the details, see the card live | What a tapped band opens | Each dish judged for that patient |

*The patients shown are made up.*

**Try it in a minute, no login needed:**

1. Open the [Tag Builder](https://mediguard-inky.vercel.app/builder.html) and tap **Sample: Ravi** or **Sample: Meera**.
2. Change any detail and watch the phone preview update.
3. Tap **Copy link** and open the link on a phone. That is the card a tapped band shows.

The admin portal, patient login and menu check work with saved patients, so they need the admin password or a patient ID.

## Features

- **Emergency card:** name, age, blood group, allergies, conditions, medicines and a one-tap **Call** button.
- **No battery:** the phone powers the NFC sticker during the tap, so there is nothing to charge.
- **Works offline:** the basics are stored on the band. A phone that has opened MEDIGUARD once can show them without internet.
- **Always up to date:** edit a saved patient online and the same band shows the new details. No rewriting.
- **AI menu check:** photograph a restaurant menu and see which dishes to avoid.
- **Two portals:** the admin manages all patients and reports. Patients log in with an ID and PIN to update their own details.

## Architecture

```mermaid
flowchart TB
    Band["Band<br/>NTAG216 NFC sticker"] -- tap --> Phone["Phone browser<br/>emergency card"]
    Phone <-- "latest details" --> API["Vercel functions"]
    API <--> DB[("Upstash Redis<br/>patient records")]
    API --> Blob[("Vercel Blob<br/>reports")]
    API <--> AI["Google Gemini<br/>menu photos"]
```

1. **Create.** The admin types the patient's details into the Tag Builder and saves them. The record gets a random 10-character ID.
2. **Write.** The builder writes a link to the sticker. It holds the basics and the ID, and must fit in the sticker's 888 bytes.
3. **Tap.** Any phone that reads NFC opens the link. The basics appear straight away, from the band itself.
4. **Refresh.** If the phone is online, the card then loads the newest full record.

A patient can also be used **without saving**. Every detail is then packed into the link after the `#`, a part that browsers do not send to any server.

## Menu check

Eating out is hard with an allergy or a medical condition. A saved patient opens **Check a restaurant menu** from their card and takes or chooses a photo. Google Gemini reads the dishes and marks each one, with a short reason:

| Colour | Meaning |
|---|---|
| **Red** | Avoid |
| **Yellow** | Check with staff |
| **Green** | No known risk |

Buttons above the results show every dish or just one colour. The AI is told to look for hidden triggers too, such as sulphites in wine or dried fruit for someone with asthma.

> **This is a guide, not a guarantee.** The AI guesses ingredients from dish names. It can miss things and may answer differently for the same menu. Always ask the restaurant staff.

## Tech stack

| Part | Technology |
|---|---|
| Band | NTAG216 NFC sticker (13.56 MHz, passive) |
| Website | HTML, CSS and JavaScript, with no framework and no build step |
| Writing to the band | Web NFC, in Chrome on Android |
| Offline use | Service worker |
| Server | Vercel serverless functions |
| Storage | Upstash Redis for records, Vercel Blob for reports |
| AI | Google Gemini |

## Getting started

### Run the tests

```bash
git clone https://github.com/Paarth-Khandelwal/mediguard.git
cd mediguard
npm test
```

The server tests use a stand-in database and AI, so they need no keys. For the browser tests, open [`test.html`](https://mediguard-inky.vercel.app/test.html) and wait for "All tests passed".

### Deploy your own

1. Import the repository into Vercel.
2. Connect an Upstash Redis database and a Vercel Blob store.
3. Add the settings listed in `.env.example` under **Settings > Environment Variables**. Never commit real keys.
4. Change the site addresses to your own: `SITE` in `api/_db.js` and `builder.html`, and `API` in each HTML page that uses it.

### Write a band

1. On an Android phone, turn on NFC and open the live site in **Chrome**.
2. Fill in the patient (or tap **Sample: Ravi**), then tap **Write to tag** and hold the sticker to the back of the phone.
3. On other phones, copy the link and the text into the NFC Tools app: link first, then text.

If there is room, the sticker also holds the basics as plain text, a backup for NFC reader apps.

## Privacy and security

This is a student project, not a certified medical device. **Please use made-up patients only.**

- **This repository** holds no patient records, passwords or keys. The real keys are set in Vercel, and `.env.example` lists only their names.
- **Unsaved patients** exist only in the link and on the sticker.
- **Saved patients** are stored in the online database, and their reports in online file storage. PINs are stored only as a hash.
- **Anyone who taps the band, or has the patient's link or ID, can read the record.** This is on purpose, so that a stranger can help. Anyone with a report's link can open that report. Never enter Aadhaar, policy or bank numbers.
- **Menu check** sends Google the menu photo and the patient's allergies, allergy reactions, conditions and medicines. It does not send the name, phone number or ID.
- **Wrong guesses are limited.** Five wrong PINs lock that ID for 15 minutes. Ten wrong admin passwords lock that internet address for 15 minutes.

## Known limits

- A phone that has never opened MEDIGUARD needs internet for the first tap. Without it, only an NFC reader app can show what is on the band.
- An unsaved patient has about 500 to 600 letters for extra details. The builder shows the space left and blocks writing when it is too long.
- The menu check allows 20 photos per patient per day.

## Project structure

| File | What it is |
|---|---|
| `index.html` | Home page: what MEDIGUARD is, with a sample card |
| `builder.html` | Tag Builder: enter details, copy the link, write or read a sticker |
| `t.html` | The emergency card a tapped band opens |
| `menu.html`, `api/menu.js` | Menu check |
| `login.html` | Patient login: edit your own details, open your card and the menu check |
| `admin.html` | Admin portal: search, edit and add patients |
| `theme.css`, `theme.js` | Shared look with dark and light modes (the emergency card does not use them) |
| `api/patient.js`, `api/_db.js` | Patient records, passwords and PINs |
| `api/upload.js` | Report upload (PDF or photo, up to 4 MB) |
| `sw.js`, `manifest.json`, `icon-*.png` | Offline use and home-screen install |
| `test.html` | Browser tests: open it and wait for "All tests passed" |
| `tests/api.test.mjs` | Server tests: run `npm test` |
| `docs/` | Screenshots used on this page, and the [brand guide](docs/brand-guidelines.md) |

## Roadmap

- Health sensors, such as heart rate and blood oxygen
- Automatic alerts to the emergency contact

## Author

Built by **Paarth Khandelwal** ([@Paarth-Khandelwal](https://github.com/Paarth-Khandelwal)).

First-semester MES project at **PES University**.

## License

Released under the [MIT License](LICENSE).
