import type {Metadata} from "next"
import Image from "next/image"
import type {SanityImageSource} from "@sanity/image-url"
import {urlFor} from "@/sanity/lib/image"
import {getPageById, getPageMetadata} from "@/sanity/data/pages"
import {sitePageSeeds} from "@/sanity/content/sitePageSeeds"
import type {HonorEntry, PresentationEntry, PublicationEntry, SanityImage} from "@/types/page"
import styles from "./page.module.css"

export const revalidate = 60

const pageId = "page-publications"
const fallbackPage = sitePageSeeds.find((page) => page.id === pageId)

export async function generateMetadata(): Promise<Metadata> {
  return getPageMetadata(pageId)
}

export default async function PublicationsPage() {
  const page = await getPageById(pageId)
  const publications = newestFirst(page?.publications?.length ? page.publications : fallbackPage?.publications || [])
  const presentations = newestFirst(page?.presentations?.length ? page.presentations : fallbackPage?.presentations || [])
  const honors = page?.honors?.length ? page.honors : fallbackPage?.honors || []

  return <main className={styles.page}>
    <header className={styles.header}>
      <h1>{page?.title || fallbackPage?.title || "Presentations and Publications"}</h1>
    </header>

    <PresentationSection entries={presentations} />
    <CitationSection title="Publications" entries={publications} />
    <HonorSection entries={honors} />
  </main>
}

function newestFirst<T extends {date?: string}>(entries: T[]): T[] {
  return [...entries].sort((a, b) => dateRank(b.date) - dateRank(a.date))
}

function dateRank(value?: string): number {
  if (!value) return 0
  const years = value.match(/\b(?:19|20)\d{2}\b/g)?.map(Number)
  if (!years?.length) return 0
  const month = value.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\b/i)?.[0].toLowerCase().slice(0, 3)
  const monthIndex = month ? ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(month) + 1 : 0
  return Math.max(...years) * 12 + monthIndex
}

function CitationSection({title, entries}: {title: string; entries: PublicationEntry[]}) {
  if (!entries.length) return null

  return <section className={styles.section} aria-labelledby="writing-heading">
    <h2 id="writing-heading">{title}</h2>
    <div className={styles.citationList}>
      {entries.map((entry) => <article className={styles.citation} key={entry._key}>
        <div className={styles.meta}>{[entry.publication, entry.date].filter(Boolean).join(" · ")}</div>
        <div className={entry.images?.length ? styles.entryWithPhotos : undefined}>
          <div>
          <h3>{entry.title}</h3>
          {entry.subtitle && <p className={styles.subtitle}>{entry.subtitle}</p>}
          {entry.collaborators && <p className={styles.byline}>By {entry.collaborators}</p>}
          {entry.description && <p className={styles.description}>{entry.description}</p>}
          </div>
          <EntryPhotos images={entry.images} />
        </div>
      </article>)}
    </div>
  </section>
}

function PresentationSection({entries}: {entries: PresentationEntry[]}) {
  if (!entries.length) return null

  return <section className={styles.section} aria-labelledby="presentations-heading">
    <h2 id="presentations-heading">Presentations</h2>
    <div className={styles.presentationList}>
      {entries.map((entry) => <article className={styles.presentation} key={entry._key}>
        <div className={styles.meta}>{[entry.event, entry.date].filter(Boolean).join(" · ")}</div>
        <div className={entry.images?.length ? styles.entryWithPhotos : undefined}>
          <div>
          <h3>{entry.title}</h3>
          {entry.description && <p>{entry.description}</p>}
          </div>
          <EntryPhotos images={entry.images} />
        </div>
      </article>)}
    </div>
  </section>
}

function EntryPhotos({images}: {images?: Array<SanityImage & {_key: string; caption?: string}>}) {
  const photos = images?.filter((photo) => photo.asset) || []
  if (!photos.length) return null
  return <div className={`${styles.entryPhotos} ${photos.length === 1 ? styles.singlePhoto : ""}`}>
    {photos.map((photo) => <figure key={photo._key}>
      <Image src={urlFor(photo as SanityImageSource).width(1000).url()} alt={photo.alt || ""} width={photo.asset?.metadata?.dimensions?.width || 1200} height={photo.asset?.metadata?.dimensions?.height || 800} sizes="(max-width: 700px) 100vw, 430px" />
      {photo.caption && <figcaption>{photo.caption}</figcaption>}
    </figure>)}
  </div>
}

function HonorSection({entries}: {entries: HonorEntry[]}) {
  if (!entries.length) return null

  return <section className={styles.section} aria-labelledby="honors-heading">
    <h2 id="honors-heading">Honors & awards</h2>
    <div className={styles.honorGrid}>
      {entries.map((entry) => <article className={styles.honor} key={entry._key}>
        <div className={styles.meta}>{[entry.organization, entry.date].filter(Boolean).join(" · ")}</div>
        <h3>{entry.title}</h3>
        {entry.description && <p>{entry.description}</p>}
      </article>)}
    </div>
  </section>
}
