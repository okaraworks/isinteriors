import { useCallback, useEffect, useState } from 'react'
import { StudioShell } from '../components/studio/StudioShell'
import { aiImagesEnabled } from '../lib/aiImages'
import { getDb } from '../lib/firebase'

interface MoodImage {
  id: string
  prompt: string
  palette?: string[]
  data: string
  createdAt?: { toDate: () => Date }
}

const SetupNote = () =>
  aiImagesEnabled ? null : (
    <p className="mb-8 border border-line bg-beige/50 p-4 text-sm text-ink-soft">
      Image generation is off, so visitors currently get copy-ready ChatGPT prompts instead. To switch it on, deploy the image worker in{' '}
      <code>workers/mood-images</code> and add its address as the <code>VITE_AI_IMAGE_URL</code> repository variable (see the README).
    </p>
  )

/** Every AI image visitors made on the mood board: what people are dreaming about. */
export default function StudioMoodImages() {
  return (
    <StudioShell title="AI mood images" intro="Rooms visitors imagined on the mood board, newest first. Images sent with a consultation also appear on that inquiry." preview={<SetupNote />}>
      {() => (
        <>
          <SetupNote />
          <Gallery />
        </>
      )}
    </StudioShell>
  )
}

function Gallery() {
  const [items, setItems] = useState<MoodImage[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setError(null)
    setLoading(true)
    try {
      const db = await getDb()
      const { collection, getDocs, limit, orderBy, query } = await import('firebase/firestore')
      const snap = await getDocs(query(collection(db, 'moodImages'), orderBy('createdAt', 'desc'), limit(60)))
      setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MoodImage, 'id'>) })))
    } catch {
      setError('Could not load images. Check that this account is listed in the admins collection and the latest Firestore rules are deployed.')
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => void load(), [load])

  const remove = async (id: string) => {
    const db = await getDb()
    const { deleteDoc, doc } = await import('firebase/firestore')
    await deleteDoc(doc(db, 'moodImages', id))
    setItems((cur) => cur.filter((i) => i.id !== id))
  }

  return (
    <div>
      {error && (
        <p role="alert" className="mb-6 text-sm text-[#9a3b2e]">
          {error}
        </p>
      )}
      <div className="flex justify-between border-b border-line pb-4 text-sm">
        <span className="text-ink-soft">{loading ? 'Loading…' : `${items.length} image${items.length === 1 ? '' : 's'}`}</span>
        <button className="link-underline" onClick={() => void load()}>
          Refresh
        </button>
      </div>
      {!loading && items.length === 0 && !error && <p className="mt-10 text-ink-soft">No AI images yet.</p>}
      <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((i) => (
          <li key={i.id} className="border border-line bg-white">
            <a href={i.data} target="_blank" rel="noopener noreferrer">
              <img src={i.data} alt={i.prompt} loading="lazy" className="aspect-square w-full object-cover" />
            </a>
            <div className="p-3 text-sm">
              <p className="line-clamp-3">{i.prompt}</p>
              {i.palette && i.palette.length > 0 && <p className="mt-1 text-xs text-ink-soft">Palette: {i.palette.join(', ')}</p>}
              <div className="mt-2 flex items-center justify-between text-xs text-ink-soft">
                <span>{i.createdAt?.toDate().toLocaleDateString()}</span>
                <button className="link-underline" onClick={() => void remove(i.id)}>
                  Delete
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
