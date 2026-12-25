// Turns .env into what the Firebase CLI needs:
// 1. your admin account (made the first time, signed in to after that)
// 2. security rules that let in only that account
// 3. the project and site names
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const stop = (m) => { console.error('\n' + m + '\n'); process.exit(1) }
if (!existsSync('.env')) stop('There is no .env file yet. Copy .env.example to .env and fill it in.')
const env = Object.fromEntries(readFileSync('.env', 'utf8').split(/\r?\n/).filter((l) => /^\s*[A-Z_]+\s*=/.test(l)).map((l) => {
  const i = l.indexOf('=')
  return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^(["'])(.*)\1$/, '$2')]
}))
// Anything starting with VITE_ is copied into the public web page
if (Object.keys(env).some((k) => /^VITE_.*(PASSWORD|SECRET)/.test(k))) stop('A password in .env starts with VITE_, which would publish it in the web page. Rename it to ADMIN_PASSWORD.')
const { VITE_FIREBASE_PROJECT_ID: project, VITE_FIREBASE_API_KEY: key, ADMIN_EMAIL: email, ADMIN_PASSWORD: password, ADMIN_SITE_ID: site } = env
if (!project || !key) stop('VITE_FIREBASE_PROJECT_ID or VITE_FIREBASE_API_KEY is empty in .env.')
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? '')) stop('ADMIN_EMAIL in .env is empty or isn’t an email address.')
if (!password || password.length < 12) stop('ADMIN_PASSWORD in .env needs at least 12 characters.')

const local = process.env.FIREBASE_AUTH_EMULATOR_HOST
const call = async (action) => {
  let res
  try {
    res = await fetch(`${local ? `http://${local}/` : 'https://'}identitytoolkit.googleapis.com/v1/accounts:${action}?key=${encodeURIComponent(key)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }),
    })
  } catch { stop('Can’t reach Firebase. Check your internet connection and try again.') }
  const body = await res.json()
  return res.ok ? { uid: body.localId } : { error: String(body.error?.message ?? res.status) }
}

let made = false, account = await call('signInWithPassword')
if (/INVALID_LOGIN_CREDENTIALS|EMAIL_NOT_FOUND/.test(account.error)) {
  account = await call('signUp')
  made = !account.error
}
if (account.error) {
  const e = account.error
  stop(/EMAIL_EXISTS|INVALID_PASSWORD/.test(e) ? 'This admin account already exists with a different password. Put the right one in ADMIN_PASSWORD, or reset it in the Firebase console under Authentication > Users.'
    : /OPERATION_NOT_ALLOWED|PASSWORD_LOGIN_DISABLED|CONFIGURATION_NOT_FOUND/.test(e) ? 'Turn on Email/Password in the Firebase console, under Authentication > Sign-in method.'
    : /ADMIN_ONLY_OPERATION/.test(e) ? 'New accounts are turned off in Firebase, and this email has no account with this password. Check ADMIN_EMAIL and ADMIN_PASSWORD.'
    : /TOO_MANY_ATTEMPTS/.test(e) ? 'Too many wrong passwords. Wait a few minutes and try again.'
    : /API.?key/i.test(e) ? 'Firebase doesn’t accept VITE_FIREBASE_API_KEY. Copy it again from Project settings.'
    : `Firebase said: ${e}`)
}
if (!/^[A-Za-z0-9_-]{6,128}$/.test(account.uid ?? '')) stop('Firebase sent back an account ID in an unexpected form, so no rules were written.')

mkdirSync('rules/out', { recursive: true })
for (const f of ['firestore.rules', 'storage.rules']) writeFileSync(`rules/out/${f}`, readFileSync(`rules/${f}`, 'utf8').replaceAll('__ADMIN_UID__', account.uid))
writeFileSync('.firebaserc', JSON.stringify({ projects: { default: project }, ...(site && { targets: { [project]: { hosting: { admin: [site] } } } }) }, null, 2) + '\n')
console.log(`Project: ${project}\n${made ? 'Admin account created' : 'Admin account found'}. The rules let in only this account.` + (site ? '' : '\nADMIN_SITE_ID is empty, so putting the admin online will not work yet.'))
