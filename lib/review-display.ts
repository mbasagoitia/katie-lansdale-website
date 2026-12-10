type ReviewText = {quote: string; attribution?: string}

const shortBoston = /^\s*[“"']?a first[-\s]class soloist[.!]?[”"']?\s*$/i
const fullBoston = /^\s*[“"']?katie lansdale was a first[-\s]class soloist[.!]?[”"']?\s*$/i
const isBoston = (review: ReviewText) => /boston globe/i.test(review.attribution || "")

/** Display the corrected Boston Globe quotation once without changing CMS data. */
export function normalizeReviewDisplay<T extends ReviewText>(reviews: T[]): T[] {
  const hasFullQuote = reviews.some((review) => isBoston(review) && fullBoston.test(review.quote))
  let hasBostonQuote = false
  return reviews.flatMap((review) => {
    if (!isBoston(review) || (!shortBoston.test(review.quote) && !fullBoston.test(review.quote))) return [review]
    if (shortBoston.test(review.quote) && hasFullQuote) return []
    if (hasBostonQuote) return []
    hasBostonQuote = true
    return [{...review, quote: "Katie Lansdale was a first-class soloist."}]
  })
}
