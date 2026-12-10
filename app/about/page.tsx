import Image from "next/image"
import type {Metadata} from "next"
import type {SanityImageSource} from "@sanity/image-url"
import {RichTextContent} from "@/components/cms/PageContent"
import {aboutPageSeed} from "@/sanity/content/aboutPageSeed"
import {sitePageSeeds} from "@/sanity/content/sitePageSeeds"
import {getPageById, getPageMetadata} from "@/sanity/data/pages"
import {urlFor} from "@/sanity/lib/image"
import {warmImagePlaceholder} from "@/lib/image-placeholder"
import type {AboutBiographySection, HonorEntry} from "@/types/page"
import styles from "./page.module.css"

export const revalidate = 60

export async function generateMetadata(): Promise<Metadata> {
  return getPageMetadata("page-about")
}

export default async function About() {
  const [page, publicationsPage] = await Promise.all([getPageById("page-about"), getPageById("page-publications")])
  const fallbackHonors = sitePageSeeds.find((entry) => entry.id === "page-publications")?.honors || []
  const honors = orderHonors(page?.honors ?? publicationsPage?.honors ?? fallbackHonors)

  if (!page) return <AboutFallback honors={honors} />

  return <AboutPage page={page} honors={honors} />
}

function AboutPage({page, honors}: {page: Awaited<ReturnType<typeof getPageById>>; honors: HonorEntry[]}) {
  const heroImageUrl = page?.heroImage?.asset
    ? urlFor(page.heroImage as SanityImageSource).width(1000).auto("format").url()
    : null
  const heroDimensions = page?.heroImage?.asset?.metadata?.dimensions
  const heroWidth = heroDimensions?.width || 4480
  const heroHeight = heroDimensions?.height || 6720
  const title = page?.title || aboutPageSeed.title
  const tagline = page?.aboutTagline || aboutPageSeed.excerpt
  const introduction = page?.aboutIntroduction?.length ? page.aboutIntroduction : aboutPageSeed.introduction
  const biographySections = page?.aboutBiographySections?.length ? page.aboutBiographySections : aboutPageSeed.biographySections

  return <div className={styles.page} data-about-redesign>
    <div className={styles.stoneStrip} aria-hidden="true" />
    <section className={styles.intro}>
      <div className={styles.portraitWrapper}>
        <Image
          className={styles.portrait}
          src={heroImageUrl || "/images/headshots/headshot-3.jpg"}
          alt={page?.heroImage?.alt || "Katie Lansdale"}
          width={heroWidth}
          height={heroHeight}
          sizes="(max-width: 1099px) 350px, 430px"
          placeholder="blur"
          blurDataURL={page?.heroImage?.asset?.metadata?.lqip || warmImagePlaceholder}
          unoptimized={Boolean(heroImageUrl)}
          preload
        />
      </div>
      <div className={styles.introTextWrapper}>
        <h1>{title}</h1>
        <p>{tagline}</p>
        <RichTextContent content={introduction} />
      </div>
    </section>

    <hr className={styles.divider} />
    <BiographySections sections={biographySections} />
    <Honors entries={honors} />
  </div>
}

function BiographySections({sections}: {sections: AboutBiographySection[]}) {
  return <div className={styles.bio}>
    {sections.map((section) => <section key={section._key}>
      <h2>{section.heading}</h2>
      <div>{section.content.split(/\n\s*\n/).filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph.trim()}</p>)}</div>
    </section>)}
  </div>
}

function orderHonors(entries: HonorEntry[]): HonorEntry[] {
  const ordered = [...entries]
  const sudlerIndex = ordered.findIndex((entry) => /sudler/i.test(entry.title))
  const coplandIndex = ordered.findIndex((entry) => /copland/i.test(entry.title))
  if (sudlerIndex > coplandIndex && coplandIndex >= 0) ordered.splice(coplandIndex, 0, ordered.splice(sudlerIndex, 1)[0])
  return ordered
}

function Honors({entries}: {entries: HonorEntry[]}) {
  if (!entries.length) return null
  return <section className={styles.honors} aria-labelledby="honors-heading">
    <p className={styles.honorsLabel}>Recognition</p>
    <h2 id="honors-heading">Honors &amp; awards</h2>
    <div className={styles.honorsGrid}>{entries.map((entry) => <article className={styles.honor} key={entry._key}>
      {(entry.organization || entry.date) && <p className={styles.honorMeta}>{[entry.organization, entry.date].filter(Boolean).join(" · ")}</p>}
      <h3>{entry.title}</h3>
      {entry.description && <p className={styles.honorDescription}>{entry.description}</p>}
    </article>)}</div>
  </section>
}

function AboutFallback({honors}: {honors: HonorEntry[]}) {
  return <div className={styles.page} data-about-redesign>
    <div className={styles.stoneStrip} aria-hidden="true" />
    <section className={styles.intro}>
      <div className={styles.portraitWrapper}>
        <Image className={styles.portrait} src="/images/headshots/headshot-3.jpg" alt="Katie Lansdale" width={4480} height={6720} sizes="(max-width: 1099px) 350px, 430px" placeholder="blur" blurDataURL={warmImagePlaceholder} preload />
      </div>
      <div className={styles.introTextWrapper}>
        <h1>About</h1>
        <p>Soloist. Chamber Musician. Educator. Artistic Catalyst.</p>
        <p>Violinist Katie Lansdale is widely acclaimed as soloist, chamber musician, educator, and artistic catalyst. She has performed as soloist and chamber artist on three continents, recording solo and trio CDs for Centaur and Triton Records.</p>
      </div>
    </section>

    <hr className={styles.divider} />
    <BiographySections sections={aboutPageSeed.biographySections} />
    <Honors entries={honors} />
  </div>
}
