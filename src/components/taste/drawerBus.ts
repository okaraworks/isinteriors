/** Lets any button open the "Your picks" drawer, optionally straight to the share card. */
export type DrawerView = 'picks' | 'share'
const EVENT = 'isoe:open-picks'

export const openTasteDrawer = (view: DrawerView = 'picks') => window.dispatchEvent(new CustomEvent<DrawerView>(EVENT, { detail: view }))

export function onOpenTasteDrawer(cb: (view: DrawerView) => void) {
  const h = (e: Event) => cb((e as CustomEvent<DrawerView>).detail ?? 'picks')
  window.addEventListener(EVENT, h)
  return () => window.removeEventListener(EVENT, h)
}
