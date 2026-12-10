import {useEffect, useMemo, useState} from "react"
import {Button, Card, Flex, Stack, Text, TextInput} from "@sanity/ui"
import {randomKey} from "@sanity/util/content"
import type {ArrayOfObjectsInputProps} from "sanity"
import {listingExpiry} from "../lib/listingExpiry"

type EventItem = {_key: string; _type?: string; title?: string; date?: string; startDate?: string; endDate?: string; expirationMode?: "expire" | "never"; expirationAt?: string; archivedAt?: string; [key: string]: unknown}

function isPast(event: EventItem, now: number) {
  const date = event.endDate || event.startDate || event.date
  return Boolean(event.archivedAt || (date && listingExpiry(event, date).getTime() <= now))
}

export default function EventArchiveInput(props: ArrayOfObjectsInputProps<EventItem>) {
  const [view, setView] = useState<"editor" | "past">("editor")
  const [search, setSearch] = useState("")
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])
  const archived = useMemo(() => (props.value || []).filter((event) => isPast(event, now)), [props.value, now])
  const past = archived.filter((event) => [event.title, event.date, event.startDate, event.endDate, event.location, event.venue, event.description].some((value) => typeof value === "string" && value.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())))
  const activeMembers = props.members.filter((member) => member.kind !== "item" || !isPast(member.item.value as EventItem, now))

  function reuse(event: EventItem) {
    const copy = {...event, _key: randomKey(), expirationMode: "expire" as const}
    delete copy.date; delete copy.startDate; delete copy.endDate; delete copy.expirationAt; delete copy.archivedAt
    props.onItemAppend(copy)
    setView("editor")
  }

  return <Stack space={4}>
    <Flex gap={2} wrap="wrap">
      <Button text="Add and edit events" mode={view === "editor" ? "default" : "ghost"} onClick={() => setView("editor")} />
      <Button text={`Past events (${archived.length})`} mode={view === "past" ? "default" : "ghost"} onClick={() => setView("past")} />
    </Flex>
    {view === "editor" ? props.renderDefault({...props, members: activeMembers, onItemMove: ({fromIndex, toIndex}) => { const from = activeMembers[fromIndex]; const to = activeMembers[toIndex]; if (from?.kind === "item" && to?.kind === "item") props.onItemMove({fromIndex: from.index, toIndex: to.index}) }}) : <Stack space={3}>
      <Text size={1}>Reuse a past/expired event. Enter a new date and expiration before publishing; the original stays in the archive.</Text>
      <TextInput placeholder="Search past events by title, location, or date" value={search} onChange={(event) => setSearch(event.currentTarget.value)} />
      {!past.length && <Text size={1} muted>No matching expired events.</Text>}
      {past.map((event) => <Card key={event._key} padding={3} border radius={2}><Flex justify="space-between" align="center" gap={3} wrap="wrap"><Stack space={2}><Text weight="semibold">{event.title || "Untitled event"}</Text><Text size={1} muted>{[event.startDate || event.date, event.location || event.venue].filter(Boolean).join(" · ")}</Text></Stack><Flex gap={2}><Button text="Reuse event" mode="ghost" disabled={props.readOnly} onClick={() => reuse(event)} /><Button text="Delete permanently" tone="critical" mode="ghost" disabled={props.readOnly} onClick={() => {if (window.confirm(`Permanently delete “${event.title || "this event"}”? This cannot be undone. Publish the page to update the website.`)) props.onItemRemove(event._key)}} /></Flex></Flex></Card>)}
    </Stack>}
  </Stack>
}
