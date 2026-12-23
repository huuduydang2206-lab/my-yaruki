# Security and what may be public

## Findings in the uploaded HTML

- The source includes a Firebase **web app config** (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`). These values identify the browser app; they are not equivalent to a service-account private key. They are kept in `js/firebase-config.js` because the browser needs them for Firebase Authentication and Firestore. Anyone can inspect this file after deployment.
- The inspected HTML did **not** contain a Firebase service-account JSON, private key, OAuth client secret, hard-coded user password, or bearer token.
- The app stores user data in browser `localStorage` and syncs it to Firestore under `users/{uid}/data/...`. The actual privacy boundary must be enforced by Firestore Security Rules, not by hiding the web config.

## Required before making the repository public

1. In Firebase Console → Firestore → Rules, publish and verify the owner-only rules in the repository's `firestore.rules`. The rule must ensure a signed-in user can read/write only `users/{their-own-uid}/...`. Test with two different accounts.
2. In Firebase Authentication → Settings → Authorized domains, keep only the domains you actually use (including your GitHub Pages domain when deployed).
3. In Google Cloud Console, review API key restrictions and restrict APIs where appropriate. Do not assume that hiding the Firebase web config protects Firestore.
4. Do not upload exported user data, screenshots containing personal data, service-account files, `.env` files, or credentials.
5. Enable billing alerts / quotas if you later move to a paid Firebase plan.

## Important distinction

A public GitHub repository will expose all committed source code and browser configuration. That is normal for a static frontend. Any real secret must stay on a trusted server or in a secure deployment secret store and must never be embedded in frontend JavaScript.
