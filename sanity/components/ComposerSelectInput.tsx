import {useEffect, useState} from "react"
import {Button, Select, Stack, Text} from "@sanity/ui"
import {set, unset, useClient, type ReferenceInputProps} from "sanity"
import {apiVersion} from "../env"
import {NewComposerForm} from "./AddMusicTool/components"
import {composerName} from "./AddMusicTool/composerName"
import {createComposer, listComposers} from "./AddMusicTool/services/music"
import type {Composer, ComposerDraft} from "./AddMusicTool/types"

export default function ComposerSelectInput(props: ReferenceInputProps) {
  const client = useClient({apiVersion})
  const [composers, setComposers] = useState<Composer[]>([])
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void listComposers(client.withConfig({useCdn: false})).then((items) => {
      if (active) { setComposers(items); setLoading(false) }
    }).catch(() => {
      if (active) { setError("Composers could not be loaded. Reload the page to try again."); setLoading(false) }
    })
    return () => { active = false }
  }, [client])

  const selected = props.value?._ref || ""
  const sorted = [...composers].sort((a, b) => composerName(a.name, a.sortName).localeCompare(composerName(b.name, b.sortName)))
  async function addComposer(draft: ComposerDraft) {
    setError(null)
    try {
      const created = await createComposer(client, draft)
      setComposers((current) => [...current, {_id: created._id, name: draft.name, sortName: draft.name}])
      props.onChange(set({_type: "reference", _ref: created._id}))
      setAdding(false)
    } catch { setError("The composer could not be added. Please try again.") }
  }

  return <Stack space={3}>
    <Select aria-label="Composer" value={selected} disabled={props.readOnly || loading || Boolean(error && !composers.length)} onChange={(event) => {
      const id = event.currentTarget.value
      props.onChange(id ? set({_type: "reference", _ref: id}) : unset())
    }}>
      <option value="">{loading ? "Loading composers…" : "Choose a composer"}</option>
      {selected && !sorted.some((composer) => composer._id === selected) && <option value={selected}>Current composer unavailable</option>}
      {sorted.map((composer) => <option key={composer._id} value={composer._id}>{composerName(composer.name, composer.sortName)}</option>)}
    </Select>
    {!adding && <Button text="Add a new composer" mode="ghost" disabled={props.readOnly} onClick={() => setAdding(true)} />}
    {adding && <NewComposerForm onSave={addComposer} onBack={() => setAdding(false)} />}
    {error && <Text size={1} style={{color: "var(--card-critical-fg-color)"}}>{error}</Text>}
  </Stack>
}
