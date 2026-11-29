import { getDb } from './firebase'

/** Small helpers for the studio-only Firestore collections (admins only, enforced by rules). */
export async function listAll<T>(coll: string): Promise<(T & { id: string })[]> {
  const db = await getDb()
  const { collection, getDocs } = await import('firebase/firestore')
  const snap = await getDocs(collection(db, coll))
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) }))
}

export async function saveItem(coll: string, id: string | null, data: Record<string, unknown>) {
  const db = await getDb()
  const { addDoc, collection, doc, serverTimestamp, setDoc } = await import('firebase/firestore')
  const clean = JSON.parse(JSON.stringify(data)) as Record<string, unknown>
  if (id) {
    await setDoc(doc(db, coll, id), { ...clean, updatedAt: serverTimestamp() }, { merge: true })
    return id
  }
  const ref = await addDoc(collection(db, coll), { ...clean, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
  return ref.id
}

export async function removeItem(coll: string, id: string) {
  const db = await getDb()
  const { deleteDoc, doc } = await import('firebase/firestore')
  await deleteDoc(doc(db, coll, id))
}

export async function getOne<T>(coll: string, id: string): Promise<T | null> {
  const db = await getDb()
  const { doc, getDoc } = await import('firebase/firestore')
  const s = await getDoc(doc(db, coll, id))
  return s.exists() ? (s.data() as T) : null
}

export async function setOne(coll: string, id: string, data: Record<string, unknown>) {
  const db = await getDb()
  const { doc, setDoc } = await import('firebase/firestore')
  await setDoc(doc(db, coll, id), JSON.parse(JSON.stringify(data)))
}

/** Documents created in the last `days` days, newest first. */
export async function recent<T>(coll: string, days: number, max = 5000): Promise<(T & { id: string; created: Date | null })[]> {
  const db = await getDb()
  const { collection, getDocs, limit, orderBy, query, Timestamp, where } = await import('firebase/firestore')
  const since = Timestamp.fromDate(new Date(Date.now() - days * 86400000))
  const snap = await getDocs(query(collection(db, coll), where('createdAt', '>=', since), orderBy('createdAt', 'desc'), limit(max)))
  return snap.docs.map((d) => {
    const data = d.data() as T & { createdAt?: { toDate: () => Date } }
    return { ...data, id: d.id, created: data.createdAt?.toDate?.() ?? null }
  })
}

/** CSV download built in the browser (no server needed). */
export function downloadCsv(filename: string, rows: (string | number | boolean | null | undefined)[][]) {
  const esc = (v: string | number | boolean | null | undefined) => {
    let s = v == null ? '' : String(v)
    if (/^[=+\-@]/.test(s)) s = `'${s}` // stop spreadsheet formula injection
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const blob = new Blob(['﻿' + rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export const copyText = async (s: string) => {
  try {
    await navigator.clipboard.writeText(s)
    return true
  } catch {
    return false
  }
}
