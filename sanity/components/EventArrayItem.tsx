import {useState} from "react"
import {Button, Dialog, Flex, Stack, Text} from "@sanity/ui"
import {set, type ObjectItemProps} from "sanity"

export default function EventArrayItem(props: ObjectItemProps) {
  const [confirming, setConfirming] = useState(false)
  return <>
    {props.renderDefault({...props, onRemove: () => setConfirming(true)})}
    {confirming && <Dialog id={`remove-event-${props.value._key}`} header="Remove event" onClose={() => setConfirming(false)} width={1}>
      <Stack space={4} padding={4}>
        <Text>Archive this event to reuse it later, or delete it permanently. Publish the page to update the website.</Text>
        <Flex gap={2} wrap="wrap">
          <Button text="Archive event" tone="primary" onClick={() => {props.inputProps.onChange(set(new Date().toISOString(), ["archivedAt"])); setConfirming(false)}} />
          <Button text="Delete permanently" tone="critical" mode="ghost" onClick={() => {if (window.confirm("Permanently delete this event? This cannot be undone.")) {props.onRemove(); setConfirming(false)}}} />
          <Button text="Cancel" mode="bleed" onClick={() => setConfirming(false)} />
        </Flex>
      </Stack>
    </Dialog>}
  </>
}
