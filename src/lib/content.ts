import { marked } from 'marked'
import pages from '../content/pages.json'
import pricing from '../content/pricing.json'
import projects from '../content/projects.json'
import site from '../content/site.json'

export interface JournalPost {
  slug: string
  title: string
  date: string
  author: string
  excerpt: string
  cover: string
  body: string
  draft: boolean
}

export interface ProjectPhoto {
  image: string
  alt: string
}

export interface PricingItem {
  name: string
  range: string
  body: string
}

const journalModules = import.meta.glob('../content/journal/*.json', { eager: true }) as Record<
  string,
  JournalPost | { default: JournalPost }
>

function digits(phone: string) {
  const raw = phone.replace(/\D/g, '')
  return raw.length === 10 ? `1${raw}` : raw
}

export const SITE = {
  name: site.name,
  tagline: site.tagline,
  area: site.area,
  phone: site.phone,
  phoneHref: `tel:+${digits(site.phone)}`,
  email: site.email,
  emailHref: `mailto:${site.email}`,
  social: site.social,
}

export const PAGES = pages
export const PROJECTS: ProjectPhoto[] = projects.items.filter((item) => item.image)
export const PRICING: PricingItem[] = pricing.items.filter((item) => item.name)

export const JOURNAL: JournalPost[] = Object.entries(journalModules)
  .map(([path, mod]) => {
    const data = 'default' in mod && mod.default ? mod.default : (mod as JournalPost)
    const slug = path.split('/').pop()?.replace(/\.json$/, '') ?? ''
    return {
      slug,
      title: data.title,
      date: data.date,
      author: data.author,
      excerpt: data.excerpt,
      cover: data.cover || '',
      body: data.body || '',
      draft: Boolean(data.draft),
    }
  })
  .filter((post) => post.slug && !post.draft)
  .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title))

export function journalPost(slug: string): JournalPost | undefined {
  return JOURNAL.find((post) => post.slug === slug)
}

export function formatJournalDate(value: string) {
  const date = new Date(value.includes('T') ? value : `${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

export function renderMarkdown(source: string) {
  return marked.parse(source, { async: false }) as string
}
