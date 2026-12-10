import {AddIcon, ArrowDownIcon, ArrowUpIcon, TrashIcon} from "@sanity/icons"
import {Button, Card, Flex, Stack, Text, TextArea, TextInput} from "@sanity/ui"
import {randomKey} from "@sanity/util/content"
import {set, type ArrayOfObjectsInputProps} from "sanity"

type BiographySection = {
  _key: string
  heading?: string
  content?: string
}

/** Keeps every About biography section editable in place instead of as a compact array preview. */
export default function BiographySectionsInput(props: ArrayOfObjectsInputProps<BiographySection>) {
  const sections = props.value || []
  const disabled = props.readOnly

  function updateSection(key: string, field: "heading" | "content", value: string) {
    props.onChange(set(value, [{_key: key}, field]))
  }

  return <Stack space={4}>
    {sections.map((section, index) => <Card key={section._key} padding={4} radius={2} border>
      <Stack space={4}>
        <Flex align="center" justify="space-between" gap={3}>
          <Text size={1} weight="semibold">Biography section {index + 1}</Text>
          <Flex gap={1}>
            <Button
              icon={ArrowUpIcon}
              mode="bleed"
              aria-label={`Move biography section ${index + 1} up`}
              disabled={disabled || index === 0}
              onClick={() => props.onItemMove({fromIndex: index, toIndex: index - 1})}
            />
            <Button
              icon={ArrowDownIcon}
              mode="bleed"
              aria-label={`Move biography section ${index + 1} down`}
              disabled={disabled || index === sections.length - 1}
              onClick={() => props.onItemMove({fromIndex: index, toIndex: index + 1})}
            />
            <Button
              icon={TrashIcon}
              mode="bleed"
              tone="critical"
              aria-label={`Delete biography section ${index + 1}`}
              disabled={disabled}
              onClick={() => props.onItemRemove(section._key)}
            />
          </Flex>
        </Flex>

        <Stack space={2}>
          <Text size={1} weight="medium">Paragraph heading</Text>
          <TextInput
            value={section.heading || ""}
            disabled={disabled}
            onChange={(event) => updateSection(section._key, "heading", event.currentTarget.value)}
          />
        </Stack>

        <Stack space={2}>
          <Text size={1} weight="medium">Paragraph content</Text>
          <TextArea
            rows={8}
            value={section.content || ""}
            disabled={disabled}
            onChange={(event) => updateSection(section._key, "content", event.currentTarget.value)}
          />
          <Text size={1} muted>Use a blank line between paragraphs.</Text>
        </Stack>
      </Stack>
    </Card>)}

    <Button
      text="Add biography section"
      icon={AddIcon}
      mode="ghost"
      disabled={disabled}
      onClick={() => props.onItemAppend({_key: randomKey(), heading: "", content: ""})}
    />
  </Stack>
}
