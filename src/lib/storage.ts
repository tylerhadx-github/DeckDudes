import type { SiteDesign } from '../types'
import { defaultDesign } from '../data/defaults'

const KEY = 'deckdudes-design'
const PNG_KEY = 'deckdudes-preview'

export function saveDesign(design: SiteDesign) {
  sessionStorage.setItem(KEY, JSON.stringify(design))
}

export function loadDesign(): SiteDesign {
  const raw = sessionStorage.getItem(KEY)
  if (!raw) return defaultDesign()
  try {
    const parsed = JSON.parse(raw) as SiteDesign
    const base = defaultDesign()
    return { ...base, ...parsed, deck: { ...base.deck, ...parsed.deck } }
  } catch {
    return defaultDesign()
  }
}

export function savePreview(dataUrl: string) {
  sessionStorage.setItem(PNG_KEY, dataUrl)
}

export function loadPreview(): string | null {
  return sessionStorage.getItem(PNG_KEY)
}
