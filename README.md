# FocusLock website

**Live site: [focus-lock-app.vercel.app](https://focus-lock-app.vercel.app)** · [Privacy policy](https://focus-lock-app.vercel.app/privacy.html)

The landing page for [FocusLock](https://github.com/dartengineer/Focus_lock/releases/latest), an Android app that blocks the apps you choose during the times you choose. It shows what the app does, offers the download, explains how to install it, and has the privacy policy. A live counter shows how many people have downloaded it.

It's a plain static site: HTML, CSS and one JavaScript file. There's no build step.

```
index.html             landing page
privacy.html           privacy policy
css/site.css           styles (same colours and font as the app)
js/site.js             release details + live download counter
js/firebase-config.js  Firebase web config for the counter (public by design)
downloads/latest.json  version, size and SHA-256 of the current APK
assets/                logo, icons, screenshots, link-preview image, Manrope font (OFL)
vercel.json            cache and security headers
```

## Deploying on Vercel (free Hobby plan)

1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. **Add New… → Project**, then import **Focus_lock**.
3. Leave the defaults (Framework Preset: **Other**, no build command, root directory `./`) and click **Deploy**.

Every push to `main` redeploys the site.

## Where the app file comes from

The Download buttons point to `https://github.com/dartengineer/Focus_lock/releases/latest/download/FocusLock.apk`. That link always serves the `FocusLock.apk` attached to the newest GitHub release. So a new version only needs:

1. A new GitHub release with the new `FocusLock.apk` attached (the app project's `tool/release_website.sh --publish` does this).
2. An updated `downloads/latest.json`, pushed here, so the page shows the new version and checksum.

## The download counter

The counter is one Cloud Firestore document, `stats/downloads`, in the `focuslock-f6f08` Firebase project. Every open page listens to it and updates live. A browser is counted once, the first time it taps Download. The security rule, which lives in the app project's `firestore.rules`, lets visitors read it and add exactly 1, nothing else.

## Previewing locally

```
python -m http.server 5050
```

Then open http://localhost:5050. On localhost the counter talks to the Firestore emulator (`firebase emulators:start --only firestore` in the app project) instead of the real database, so local testing never changes the real count. Without the emulator the page still works; the counter just stays hidden.
