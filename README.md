# For-Pretty-Women-Admin

Add, publish, hide and delete the products on the website. It is a separate project from the website, with its own address and its own sign-in.

    npm install
    npm run dev        # http://localhost:5180

Without a `.env` file it runs in demo mode: everything works, nothing is saved.

## Connect Firebase

Do these once, in the [Firebase console](https://console.firebase.google.com).

1. **Create a project.** Use the same project for the website and this admin.
2. **Authentication** > Get started > Sign-in method > turn on **Email/Password**. Leave the email link option off.
3. **Firestore Database** > Create database > production mode. For visitors in India pick `asia-south1` (Mumbai). The location can't be changed later.
4. **Storage** > Get started. Firebase may ask you to move to the pay-as-you-go Blaze plan for this. Set a budget alert if you do.
5. **Hosting** > Get started, then **Add another site** for this admin. The first site is the public website.
6. **Project settings > Your apps > Web app (`</>`)**. Firebase shows a config block with the values for the next step.

Copy `.env.example` to `.env` and fill it in:

| Name | Where it comes from |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | `apiKey` in the config block |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
| `VITE_FIREBASE_APP_ID` | `appId` |
| `VITE_SITE_URL` | the public website's address |
| `ADMIN_EMAIL` | the email you want to sign in with |
| `ADMIN_PASSWORD` | a password you choose, 12 characters or more |
| `ADMIN_SITE_ID` | the name of the second Hosting site |

`npm run deploy:rules` creates your admin account from the email and password, then lets only that account in. The password stays in `.env` on your computer and is never part of the web page. No service account key is needed.

**To change the password:** open Authentication > Users in the Firebase console, delete the user, put the new password in `.env`, and run `npm run deploy:rules` again. Your products are not affected.

## Put it online

    firebase login
    npm run deploy:rules   # who may read and write. Also makes your admin account
    npm run deploy         # this admin

After the first run, open Authentication > Settings > User actions and turn off **Enable create (sign-up)**, so nobody else can make an account. They couldn't open the admin anyway, but it keeps the list clean.

Then the website. In its folder, copy `.env.example` to `.env`, set `VITE_FIREBASE_PROJECT_ID` to the same project, and run:

    npm run build
    firebase deploy --only hosting --project YOUR_PROJECT_ID

Once that value is set, the website shows your live products in place of the samples.

## How it works

- `products/{code}` holds every product, drafts included. Only admins can read it.
- `site/catalog` is one document with all the live products. The website reads only this, so a visit costs one read however many products there are. Firestore limits a document to 1 MB, which is roughly 1,200 live products.
- Photos are resized in the browser to 800 x 1000 and stored under `products/{code}/` in Storage.
- The rules in `rules/` decide who gets in. Hiding buttons in this app is not what protects the data.

## Tests

    npm test

Needs the Firebase CLI and Java 21 or newer. It uses a local emulator and never touches your project.
