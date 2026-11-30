import type { User } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { firebaseEnabled, getAuthInstance, getDb } from '../lib/firebase'

/**
 * Firebase Auth state for the staff-only studio area.
 * Anyone can sign in with Google, but only accounts listed in /admins/{uid}
 * get `isAdmin` (and the Firestore rules enforce the same list).
 */
// Remember the last answer for this tab, so moving between studio pages doesn't
// flash "Checking sign-in…" while Firebase re-confirms it.
let lastKnown: { user: User | null; isAdmin: boolean } | null = null

export function useStudioAuth() {
  const [user, setUser] = useState<User | null>(lastKnown?.user ?? null)
  const [isAdmin, setIsAdmin] = useState(lastKnown?.isAdmin ?? false)
  const [ready, setReady] = useState(!firebaseEnabled || lastKnown !== null)

  useEffect(() => {
    if (!firebaseEnabled) return
    let unsub = () => {}
    void getAuthInstance().then(async (auth) => {
      const { onAuthStateChanged } = await import('firebase/auth')
      unsub = onAuthStateChanged(auth, async (u) => {
        let admin = false
        if (u) {
          try {
            const { doc, getDoc } = await import('firebase/firestore')
            admin = (await getDoc(doc(await getDb(), 'admins', u.uid))).exists()
          } catch {
            admin = false
          }
        }
        lastKnown = { user: u, isAdmin: admin }
        setUser(u)
        setIsAdmin(admin)
        setReady(true)
      })
    })
    return () => unsub()
  }, [])

  const signIn = async (email: string, password: string) => {
    const auth = await getAuthInstance()
    const { signInWithEmailAndPassword } = await import('firebase/auth')
    await signInWithEmailAndPassword(auth, email, password)
  }
  /** One-tap Google sign-in (popup; falls back to a full-page redirect if popups are blocked). */
  const signInWithGoogle = async () => {
    const auth = await getAuthInstance()
    const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = await import('firebase/auth')
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    try {
      await signInWithPopup(auth, provider)
    } catch (e) {
      const code = (e as { code?: string }).code
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') await signInWithRedirect(auth, provider)
      else throw e
    }
  }
  const signOut = async () => {
    const auth = await getAuthInstance()
    const { signOut: so } = await import('firebase/auth')
    await so(auth)
  }
  return { user, isAdmin, ready, signIn, signInWithGoogle, signOut }
}
