# DAYORA

A personal productivity dashboard with calendar, tasks, habits, flashcards, notes, expenses, study tracking, reports, themes and Firebase account sync.

## Project structure

```text
DAYORA/
├── index.html
├── css/style.css
├── js/
│   ├── i18n.js
│   ├── firebase-config.js
│   ├── firebase-sync.js
│   ├── app.js
│   └── gamification.js
├── docs/SECURITY.md
├── firestore.rules
└── .gitignore
```

## Run locally

Because this is a static site, you can open `index.html` directly for most local features. For a more reliable test, serve this folder with a local static server (for example VS Code Live Server). Firebase Authentication and Firestore require an internet connection and the correct Firebase project settings.

## Deploy with GitHub Pages

1. Create a GitHub repository and upload the contents of this folder (not the parent folder).
2. In GitHub, open **Settings → Pages**.
3. Choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
4. Wait for GitHub Pages to publish the site.
5. In Firebase Console → Authentication → Settings → Authorized domains, add the GitHub Pages domain (for example `yourname.github.io`).
6. Publish the Firestore rules in `firestore.rules` from Firebase Console → Firestore Database → Rules. Review the rules before publishing.

## Firebase configuration

`js/firebase-config.js` contains the Firebase **web app configuration** from the original HTML. Firebase web config (including `apiKey`) is intended to be present in browser code and is not an admin credential. It does not secure your database. Protect Firestore with restrictive Security Rules, enable only the authentication providers you use, and apply appropriate API-key restrictions in Google Cloud where compatible with Firebase.

Never commit service-account JSON files, private keys, admin SDK credentials, passwords, recovery codes, or private user exports. See [`docs/SECURITY.md`](docs/SECURITY.md).

## Data compatibility

The original localStorage key names and the order of application scripts have been preserved to avoid disrupting existing browser data and cross-device sync. Back up your data before making major changes.
