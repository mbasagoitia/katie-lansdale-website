import {Card, Stack, Text} from "@sanity/ui"

export default function MusicStoreNotice() {
  return <Card padding={4} tone="primary" radius={2}><Stack space={3}><Text weight="semibold">Adding music to Watch / Listen</Text><Text>Upload music and manage sale listings in Music Store.</Text><Text><a href="/studio/structure/music-store">Open Music Store →</a></Text></Stack></Card>
}
