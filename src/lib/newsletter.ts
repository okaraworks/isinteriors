import { getSource } from './attribution'
import { firebaseEnabled, getDb } from './firebase'

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Saves a consented newsletter sign-up. Returns 'exists' if this email already signed up. */
export async function subscribe(email: string, name: string): Promise<'ok' | 'exists' | 'demo'> {
  const e = email.trim().toLowerCase()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || e.length > 160) throw new Error('Please enter a valid email address.')
  if (!firebaseEnabled) {
    await new Promise((r) => setTimeout(r, 500))
    return 'demo'
  }
  const db = await getDb()
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
  try {
    await setDoc(doc(db, 'subscribers', await sha256(e)), { email: e, ...(name.trim() ? { name: name.trim().slice(0, 80) } : {}), consent: true, source: getSource(), createdAt: serverTimestamp() })
    return 'ok'
  } catch (err) {
    // Rules refuse overwriting an existing sign-up, which surfaces as permission-denied.
    if (err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === 'permission-denied') return 'exists'
    throw err
  }
}
