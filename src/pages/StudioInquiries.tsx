import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { StudioShell } from '../components/studio/StudioShell'
import { getDb } from '../lib/firebase'

interface Inquiry {
  id: string
  type: string
  name: string
  phone: string
  email: string
  location: string
  propertyType: string
  preferredDate: string
  description: string
  design?: string
  moodboard?: string[]
  estimate?: string
  pin?: { lat: number; lng: number }
  source?: string
  likes?: string[]
  photoCount: number
  photoStorage?: string
  photoUrls?: string[]
  status: string
  createdAt?: { toDate: () => Date }
}

const STATUSES = ['new', 'contacted', 'scheduled', 'closed'] as const

/**
 * Studio inbox: sign in with Firebase Authentication (email/password) to read
 * inquiries. Access is enforced by firestore.rules — only users listed in the
 * `admins` collection can read or update inquiries.
 */
export default function StudioInquiries() {
  return <StudioShell title="Inquiries">{() => <InquiryList />}</StudioShell>
}

function InquiryList() {
  const [error, setError] = useState<string | null>(null)
  const [items, setItems] = useState<Inquiry[]>([])
  const [open, setOpen] = useState<string | null>(null)
  const [photos, setPhotos] = useState<Record<string, string[]>>({})
  const [aiImgs, setAiImgs] = useState<Record<string, { src: string; prompt: string }[]>>({})

  /** AI images the client generated on the mood board travel as "ai-<moodImages id>". */
  const loadAiImages = async (inq: Inquiry) => {
    const ids = (inq.moodboard ?? []).filter((m) => m.startsWith('ai-')).map((m) => m.slice(3))
    if (aiImgs[inq.id] || !ids.length) return
    const db = await getDb()
    const { doc, getDoc } = await import('firebase/firestore')
    const snaps = await Promise.all(ids.map((id) => getDoc(doc(db, 'moodImages', id)).catch(() => null)))
    const found = snaps.filter((s) => s?.exists()).map((s) => ({ src: s!.data()!.data as string, prompt: s!.data()!.prompt as string }))
    setAiImgs((p) => ({ ...p, [inq.id]: found }))
  }

  const load = useCallback(async () => {
    setError(null)
    try {
      const db = await getDb()
      const { collection, getDocs, limit, orderBy, query } = await import('firebase/firestore')
      const snap = await getDocs(query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(100)))
      setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Inquiry, 'id'>) })))
    } catch {
      setError('Could not load inquiries. Check that this account is listed in the admins collection.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const setStatus = async (id: string, status: string) => {
    const db = await getDb()
    const { doc, updateDoc } = await import('firebase/firestore')
    await updateDoc(doc(db, 'inquiries', id), { status })
    setItems((cur) => cur.map((i) => (i.id === id ? { ...i, status } : i)))
  }

  const loadPhotos = async (inq: Inquiry) => {
    if (photos[inq.id] || !inq.photoCount) return
    const db = await getDb()
    if (inq.photoStorage === 'cloudinary') {
      setPhotos((p) => ({ ...p, [inq.id]: (inq.photoUrls ?? []).filter((u) => u.startsWith('https://res.cloudinary.com/')) }))
      return
    }
    if (inq.photoStorage === 'storage') {
      const { getFirebaseApp } = await import('../lib/firebase')
      const { getStorage, ref, listAll, getDownloadURL } = await import('firebase/storage')
      const res = await listAll(ref(getStorage(await getFirebaseApp()), `inquiries/${inq.id}`))
      const urls = await Promise.all(res.items.map((r) => getDownloadURL(r)))
      setPhotos((p) => ({ ...p, [inq.id]: urls }))
    } else {
      const { collection, getDocs, orderBy, query } = await import('firebase/firestore')
      const snap = await getDocs(query(collection(db, 'inquiries', inq.id, 'photos'), orderBy('index')))
      setPhotos((p) => ({ ...p, [inq.id]: snap.docs.map((d) => d.data().data as string) }))
    }
  }

  return (
          <div>
            {error && (
              <p role="alert" className="mb-6 text-sm text-[#9a3b2e]">
                {error}
              </p>
            )}
            <div className="flex justify-end border-b border-line pb-4 text-sm">
              <button className="link-underline" onClick={() => void load()}>
                Refresh
              </button>
            </div>
            {items.length === 0 && <p className="mt-10 text-ink-soft">No inquiries yet.</p>}
            <ul className="divide-y divide-line">
              {items.map((i) => (
                <li key={i.id} className="py-6">
                  <button
                    className="grid w-full gap-2 text-left sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-8"
                    aria-expanded={open === i.id}
                    onClick={() => {
                      setOpen(open === i.id ? null : i.id)
                      void loadPhotos(i)
                      void loadAiImages(i)
                    }}
                  >
                    <span>
                      <span className="font-display text-2xl">{i.name}</span>
                      <span className="ml-3 text-xs uppercase tracking-[0.18em] text-taupe-ink">{i.type === 'site-visit' ? 'Site visit' : 'Consultation'}</span>
                    </span>
                    <span className="text-sm text-ink-soft">{i.createdAt?.toDate().toLocaleString()}</span>
                    <span className={`justify-self-start px-3 py-1 text-xs uppercase tracking-[0.15em] ${i.status === 'new' ? 'bg-espresso text-ivory' : 'bg-beige'}`}>{i.status}</span>
                  </button>
                  {open === i.id && (
                    <div className="mt-6 grid gap-8 lg:grid-cols-2">
                      <dl className="grid grid-cols-[9rem_1fr] gap-y-2 text-sm">
                        {(
                          [
                            ['Phone', i.phone],
                            ['Email', i.email],
                            ['Location', i.location],
                            ['Property', i.propertyType],
                            ['Preferred date', i.preferredDate || 'Flexible'],
                            ['Design', i.design],
                            ['Moodboard', i.moodboard?.map((m) => (m.startsWith('ai-') ? 'AI image' : m)).join(', ')],
                            ['Estimate', i.estimate],
                            ['Saved designs', i.likes?.join(', ')],
                            ['Came from', i.source],
                          ] as const
                        )
                          .filter(([, v]) => v)
                          .map(([k, v]) => (
                            <div key={k} className="contents">
                              <dt className="text-ink-soft">{k}</dt>
                              <dd>{v}</dd>
                            </div>
                          ))}
                        {i.pin && (
                          <div className="contents">
                            <dt className="text-ink-soft">Map pin</dt>
                            <dd>
                              <a className="link-underline" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${i.pin.lat}&mlon=${i.pin.lng}#map=17/${i.pin.lat}/${i.pin.lng}`}>
                                Open on map ↗
                              </a>{' '}
                              <a className="link-underline ml-3" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${i.pin.lat},${i.pin.lng}`}>
                                Directions ↗
                              </a>
                            </dd>
                          </div>
                        )}
                        <dt className="text-ink-soft">Description</dt>
                        <dd className="whitespace-pre-wrap">{i.description || <span className="text-ink-soft">Not given</span>}</dd>
                        <dt className="text-ink-soft">Status</dt>
                        <dd>
                          <select value={i.status} onChange={(e) => void setStatus(i.id, e.target.value)} className="border border-line bg-transparent px-2 py-1">
                            {STATUSES.map((s) => (
                              <option key={s}>{s}</option>
                            ))}
                          </select>
                        </dd>
                        <dt className="text-ink-soft">Won the job?</dt>
                        <dd>
                          <Link to={`/studio/projects?from=${encodeURIComponent(i.id)}`} className="inline-flex items-center gap-1.5 rounded-full bg-espresso px-4 py-2 text-xs font-semibold text-ivory">
                            Start a project from this inquiry →
                          </Link>
                        </dd>
                      </dl>
                      <div className="grid grid-cols-3 gap-2">
                        {(photos[i.id] ?? []).map((src, k) => (
                          <a key={k} href={src} target="_blank" rel="noopener noreferrer">
                            <img src={src} alt={`Photo ${k + 1} from ${i.name}`} className="aspect-square w-full object-cover" loading="lazy" />
                          </a>
                        ))}
                        {(aiImgs[i.id] ?? []).map((img, k) => (
                          <figure key={`ai${k}`} className="relative">
                            <img src={img.src} alt={`AI mood image: ${img.prompt}`} title={img.prompt} className="aspect-square w-full object-cover" loading="lazy" />
                            <figcaption className="absolute left-1 top-1 bg-ivory/90 px-1.5 py-0.5 text-[0.625rem] uppercase tracking-[0.15em]">AI</figcaption>
                          </figure>
                        ))}
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
  )
}
