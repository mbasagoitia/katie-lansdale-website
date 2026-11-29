import type {Metadata} from "next"
import Image from "next/image"
import type {SanityImageSource} from "@sanity/image-url"
import {getNewsAndEvents} from "@/sanity/data/newsAndEvents"
import {getPageMetadata} from "@/sanity/data/pages"
import {urlFor} from "@/sanity/lib/image"
import type {HighlightedEvent, NewsItem} from "@/types/newsAndEvents"
import styles from "./page.module.css"
import {externalUrl} from "@/lib/external-url"

export const revalidate = 60

export async function generateMetadata(): Promise<Metadata> {
  return getPageMetadata("page-news-and-events")
}

export default async function NewsAndEventsPage() {
  const {news, events} = await getNewsAndEvents()
  const eventMonths = groupEventsByMonth(events)
  const nextEvent = events.slice().sort((a, b) => eventStartDate(a).localeCompare(eventStartDate(b)))[0]
  const topMonth = nextEvent ? monthLabel(eventStartDate(nextEvent)) : (news[0] ? monthLabel(news[0].date) : monthLabel(new Date().toISOString()))

  return <main className={styles.page} data-quiet-background>
    {!news.length && eventMonths.length > 0 && <header className={styles.header}><h1 className={styles.monthHeading}>{topMonth}</h1></header>}

    {news.length > 0 && <section className={styles.contentSection} aria-labelledby="news-heading">
      <h2 className={styles.sectionHeading} id="news-heading">News</h2>
      <div className={styles.list}>{news.map((item) => <NewsCard key={item._key} item={item} />)}</div>
    </section>}

    {eventMonths.length > 0 && <section className={styles.contentSection} aria-labelledby="events-heading">
      <h2 className={styles.sectionHeading} id="events-heading">Highlighted Events</h2>
      {eventMonths.map((group, index) => <div className={styles.monthGroup} key={group.key}>
        {(index > 0 || news.length > 0) && <h2 className={styles.monthHeading}>{group.label}</h2>}
        <div className={styles.list} aria-label={`Highlighted events for ${group.label}`}>{group.events.map((event) => <EventCard key={event._key} event={event} />)}</div>
      </div>)}
    </section>}

    {!news.length && !events.length && <p className={styles.empty}>Check back later for upcoming news and events.</p>}
  </main>
}

function NewsCard({item}: {item: NewsItem}) {
  return <article className={styles.item}>
    <ItemImage image={item.image} />
    <div className={styles.details}>
      <p className={styles.date}>{formatNewsDate(item)}</p>
      <h2><LinkedTitle title={item.title} href={item.linkUrl} /></h2>
      <p className={styles.description}>{item.description}</p>
    </div>
  </article>
}

function EventCard({event}: {event: HighlightedEvent}) {
  return <article className={styles.item}>
    <ItemImage image={event.image} />
    <div className={styles.details}>
      <p className={styles.date}>{formatEventDate(event)}</p>
      <h2><LinkedTitle title={event.title} href={event.linkUrl} /></h2>
      {event.location && <p className={styles.location}>{event.location}</p>}
      <p className={styles.description}>{event.description}</p>
    </div>
  </article>
}

function ItemImage({image}: {image?: NewsItem["image"]}) {
  const imageUrl = image ? urlFor(image as SanityImageSource).width(900).url() : null
  const dimensions = image?.asset?.metadata?.dimensions
  const width = dimensions?.width || 900
  const height = dimensions?.height || 600

  return <div className={styles.media}>{imageUrl
    ? <Image className={styles.image} src={imageUrl} alt={image?.alt || ""} width={width} height={height} sizes="(max-width: 720px) 100vw, 300px" />
    : <div className={styles.imagePlaceholder} aria-label="Placeholder image"><span>Placeholder<br />Image</span></div>
  }</div>
}

function LinkedTitle({title, href}: {title: string; href?: string}) {
  const url = externalUrl(href)
  return url ? <a href={url} target="_blank" rel="noreferrer">{title} <span aria-hidden="true">↗</span></a> : title
}

function groupEventsByMonth(events: HighlightedEvent[]) {
  const groups = new Map<string, {key: string; label: string; events: HighlightedEvent[]}>()
  for (const event of events) {
    const startDate = eventStartDate(event)
    const key = monthKey(startDate)
    const group = groups.get(key) || {key, label: monthLabel(startDate), events: []}
    group.events.push(event)
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key))
}

function monthKey(value: string) {
  return value.slice(0, 7)
}

function monthLabel(value: string) {
  return new Intl.DateTimeFormat("en-US", {timeZone: "UTC", month: "long", year: "numeric"}).format(calendarDate(value))
}

function formatNewsDate(item: NewsItem) {
  const date = new Intl.DateTimeFormat("en-US", {timeZone: "UTC", month: "long", day: "numeric", year: "numeric"}).format(calendarDate(item.date))
  return item.time ? `${date} · ${item.time}` : date
}

function eventStartDate(event: HighlightedEvent) {
  return event.startDate
}

function formatEventDate(event: HighlightedEvent) {
  if (event.dateDisplay) return event.dateDisplay
  const startDate = eventStartDate(event)
  const dates = event.endDate && event.endDate !== startDate
    ? `${formatCalendarDate(startDate)}–${formatCalendarDate(event.endDate)}`
    : formatCalendarDate(startDate)
  return event.startTime ? `${dates} · ${event.startTime}` : dates
}

function formatCalendarDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {timeZone: "UTC", month: "long", day: "numeric"}).format(calendarDate(value))
}

function calendarDate(value: string) {
  return new Date(`${value}T12:00:00.000Z`)
}
