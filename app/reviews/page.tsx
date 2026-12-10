import type {Metadata} from "next"
import {getPageById, getPageMetadata} from "@/sanity/data/pages"
import styles from "./page.module.css"
import {normalizeReviewDisplay} from "@/lib/review-display"

export const revalidate = 60

const reviewsPageId = "page-reviews"
const fallbackQuotes = [
  { _key: "fallback-bold", quote: "A bold and expressive soloist.", attribution: "Boston Globe" },
  { _key: "fallback-stunning", quote: "A stunning musician and wonderful soloist, communicating an infectious joy … a wonderful addition to the international music scene.", attribution: "Berliner Morgenpost" },
  { _key: "fallback-remarkable", quote: "It was a remarkable evening—one in which the music seemed as it must have when played the very first time, perhaps from still-damp manuscript paper. It was that revealing. It was that good.", attribution: "Raleigh-Durham Spectator" },
]

export async function generateMetadata(): Promise<Metadata> {
  return getPageMetadata(reviewsPageId)
}

export default async function ReviewsPage() {
  const reviewsPage = await getPageById(reviewsPageId)
  const sourceQuotes = reviewsPage?.reviews?.length ? reviewsPage.reviews : fallbackQuotes
  const quotes = normalizeReviewDisplay(sourceQuotes)
  const originalFeatured = sourceQuotes.find((quote) => quote._key === reviewsPage?.featuredReviewKey)
  const normalizedFeatured = originalFeatured ? normalizeReviewDisplay([originalFeatured])[0] : undefined
  const featured = quotes.find((quote) => quote._key === reviewsPage?.featuredReviewKey) || (normalizedFeatured && quotes.find((quote) => quote.quote === normalizedFeatured.quote && quote.attribution?.includes("Boston Globe")))
  const displayQuotes = featured ? [featured, ...quotes.filter((quote) => quote._key !== featured._key)] : quotes

  return <div data-reviews-redesign>
    <div className={styles.stoneStrip} aria-hidden="true" />
    <div className={styles.page}>
    <header className={styles.header}>
      <h1>{reviewsPage?.title || "Reviews"}</h1>
    </header>

    <section className={styles.reviewList} aria-label="Reviews and critical acclaim">
      {displayQuotes.map((item) => <figure className={`${styles.review} ${item.quote.length > 220 ? styles.longReview : ""}`} key={item._key}>
        <blockquote>“{item.quote}”</blockquote>
        {item.attribution && <figcaption>— {item.attribution}</figcaption>}
      </figure>)}
    </section>
    </div>
  </div>
}
