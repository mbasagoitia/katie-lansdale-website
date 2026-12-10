import {client} from "@/sanity/lib/client"
import {listingExpiry} from "@/sanity/lib/listingExpiry"
import {newsAndEventsQuery} from "@/sanity/queries/newsAndEvents"
import type {HighlightedEvent, NewsItem} from "@/types/newsAndEvents"

export async function getNewsAndEvents(now = new Date()): Promise<{news: NewsItem[]; events: HighlightedEvent[]}> {
  const page = await client.withConfig({useCdn: false}).fetch<{newsItems?: NewsItem[]; highlightedEvents?: HighlightedEvent[]} | null>(newsAndEventsQuery)
  return {
    news: (page?.newsItems || []).filter((item) => listingExpiry(item, item.date) > now),
    events: (page?.highlightedEvents || []).filter((item) => !item.archivedAt && eventExpiry(item) > now).sort((a, b) => eventStartDate(a).localeCompare(eventStartDate(b))),
  }
}

function eventExpiry(event: HighlightedEvent): Date {
  return listingExpiry(event, event.endDate || eventStartDate(event))
}

function eventStartDate(event: HighlightedEvent): string {
  return event.startDate
}
