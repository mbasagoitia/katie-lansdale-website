import {defineQuery, groq} from "next-sanity"

const imageProjection = "image{alt, asset->{_id, url, metadata {dimensions, lqip}}}"

export const newsAndEventsQuery = defineQuery(groq`
  *[_id == "page-news-and-events"][0] {
    newsItems[] {
      _key, title, date, time, description, linkUrl, expirationMode, expirationAt, ${imageProjection}
    },
    highlightedEvents[] {
      _key, title, startDate, startTime, endDate, dateDisplay, description, location, linkUrl, expirationMode, expirationAt, archivedAt, ${imageProjection}
    }
  }
`)
