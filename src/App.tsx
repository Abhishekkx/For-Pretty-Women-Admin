import { useEffect, useState } from 'react'
import { loadBackend, missing, type Backend, type Trouble, type User } from './data/backend'
import { byOrder, type Product } from './data/product'
import { Editor } from './components/Editor'
import { Import } from './components/Import'
import { List } from './components/List'
import { Ask, explain, Toast, useHash } from './lib/ui'

export function App() {
  const [api, setApi] = useState<Backend>(), [user, setUser] = useState<User | null>(), [list, setList] = useState<Product[]>(), [bad, setBad] = useState<Trouble | null>(null)
  const [crash, setCrash] = useState('')
  const hash = useHash()

  useEffect(() => { if (!missing.length) loadBackend().then(setApi, (e) => setCrash(explain(e))) }, [])
  useEffect(() => api?.onUser(setUser), [api])
  useEffect(() => {
    setList(undefined); setBad(null)
    if (api && user) return api.watch((l) => { setList(l.sort(byOrder)); setBad(null) }, setBad)
  }, [api, user])

  if (missing.length || crash) return <Gate title="The credentials aren’t complete"><p>{crash || <>These values are still empty in <code>.env</code>: {missing.join(', ')}. Fill them in, then restart the admin.</>}</p></Gate>
  if (!api || user === undefined) return <Gate title="Opening the wardrobe" />
  if (!user) return <SignIn api={api} />
  if (bad === 'denied') return (
    <Gate title="This account can’t manage products">
      <p>You’re signed in as {user.email}. If this is the admin account, run <code>npm run deploy:rules</code> in the admin folder, then reload.</p>
      <button className="btn plain" onClick={() => void api.signOut()}>Use another account</button>
    </Gate>)

  const code = hash.match(/^#\/edit\/(\d+)$/)?.[1], piece = code && list?.find((p) => p.code === code)
  return (
    <>
      {api.demo && <p className="demo">Demo mode. Everything works, but nothing is saved until you add your Firebase credentials.</p>}
      <header className="top">
        <a href="#/" className="brand"><img src="/icon.svg" alt="" width={40} height={40} />Hand Picked</a>
        <nav aria-label="Main"><a href="#/" aria-current={hash === '#/' ? 'page' : undefined}>Products</a><a href="#/import" aria-current={hash === '#/import' ? 'page' : undefined}>Import</a>
          {!api.demo && <button onClick={() => void api.signOut()} title={user.email}>Sign out</button>}</nav>
      </header>
      <main>
        {bad === 'offline' && <p className="demo">Can’t reach Firebase right now. Check your connection, then reload.</p>}
        {!list ? <p className="wait">Loading products</p>
          : hash === '#/new' ? <Editor key="new" api={api} list={list} />
          : piece ? <Editor key={code} api={api} list={list} piece={piece} />
          : code ? <div className="none"><h1>No product {code}</h1><p>It may have been deleted.</p><a className="btn" href="#/">See all products</a></div>
          : hash === '#/import' ? <Import api={api} list={list} />
          : <List api={api} list={list} />}
      </main>
      <Toast /><Ask />
    </>
  )
}

const Gate = ({ title, children }: { title: string; children?: React.ReactNode }) => <div className="gate"><img src="/icon.svg" alt="" width={84} height={84} /><h1>{title}</h1>{children}</div>
function SignIn({ api }: { api: Backend }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const go = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget), email = String(f.get('email')).trim(), password = String(f.get('password'))
    if (!email || !password) return setError('Enter your email and password.')
    setBusy(true); setError('')
    try { await api.signIn(email, password) } catch (x) {
      const c = (x as { code?: string }).code ?? ''
      setError(/invalid-credential|wrong-password|user-not-found|invalid-email/.test(c) ? 'That email and password don’t match.'
        : /too-many-requests/.test(c) ? 'Too many tries. Wait a few minutes, then try again.'
        : /operation-not-allowed|configuration-not-found/.test(c) ? 'Turn on Email/Password in the Firebase console, under Authentication > Sign-in method.'
        : /network/.test(c) ? 'Can’t reach Firebase. Check your connection and try again.' : explain(x))
      setBusy(false)
    }
  }
  return (
    <Gate title="Hand Picked admin">
      <form className="sign" onSubmit={go} noValidate>
        <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" autoCapitalize="none" autoFocus aria-describedby="sign-m" /></div>
        <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" aria-describedby="sign-m" /></div>
        <p id="sign-m" className="sign-m" role="alert">{error}</p>
        <button className="btn big" disabled={busy}>{busy ? 'Signing in' : 'Sign in'}</button>
      </form>
    </Gate>
  )
}
