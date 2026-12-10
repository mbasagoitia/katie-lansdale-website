import {useState} from "react"
import {Card, Container, Stack, Text} from "@sanity/ui"
import AddRecordingWorkflow from "./AddRecordingWorkflow"
import {Choice} from "./components"
import CreateAlbumWorkflow from "./CreateAlbumWorkflow"
import MusicLibrary from "./MusicLibrary"
import ProductLibrary from "./ProductLibrary"

export default function AddMusicTool() {
  const [mode, setMode] = useState<"landing" | "recording" | "album" | "library" | "products">("landing")
  const reset = () => setMode("landing")
  return <Container width={2} padding={5}><Stack space={5}>
    {mode === "landing" && <Card padding={5} radius={2} shadow={1}><Stack space={5}><Text size={4} weight="bold">Music Store</Text><Text size={2}>What would you like to do?</Text><Choice title="Upload music" description="Add a recording to your music library" onClick={() => setMode("recording")} /><Choice title="Manage music" description="View uploaded music, organize recordings into albums, and manage music for sale on your site." onClick={() => setMode("library")} /></Stack></Card>}
    {mode === "recording" && <AddRecordingWorkflow onCancel={reset} onComplete={reset} />}
    {mode === "album" && <CreateAlbumWorkflow onCancel={() => setMode("library")} />}
    {mode === "library" && <><Card padding={4} radius={2} shadow={1}><Choice title="Create an album" description="Organize uploaded recordings into an album" onClick={() => setMode("album")} /></Card><MusicLibrary onBack={reset} /></>}
    {mode === "products" && <ProductLibrary onBack={reset} />}
  </Stack></Container>
}
