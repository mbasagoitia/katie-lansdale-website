import {Card, Stack, Text} from "@sanity/ui"

export default function HonorsEditorNotice() {
  return <Card padding={4} tone="primary" radius={2}><Stack space={3}>
    <Text weight="semibold">Honors &amp; awards</Text>
    <Text>The About page displays the awards stored with Presentations and Publications. Use the existing awards list there to edit them.</Text>
    <Text><a href="/studio/intent/edit/id=page-publications;type=page">Open awards editor →</a></Text>
  </Stack></Card>
}
