import {Select, Stack, Text} from "@sanity/ui"
import {set, unset, useFormValue, type StringInputProps} from "sanity"

type Review = {_key: string; quote?: string; attribution?: string}

export default function FeaturedReviewInput(props: StringInputProps) {
  const reviews = (useFormValue(["reviews"]) || []) as Review[]
  const selectedExists = reviews.some((review) => review._key === props.value)
  return <Stack space={3}>
    <Select
      {...props.elementProps}
      value={props.value || ""}
      disabled={props.readOnly}
      onChange={(event) => props.onChange(event.currentTarget.value ? set(event.currentTarget.value) : unset())}
    >
      <option value="">Use the first review</option>
      {props.value && !selectedExists && <option value={props.value}>Previously selected review is no longer available</option>}
      {reviews.map((review) => <option key={review._key} value={review._key}>
        {[review.quote || "Untitled review", review.attribution].filter(Boolean).join(" — ")}
      </option>)}
    </Select>
    {!reviews.length && <Text size={1} muted>Add a review below to select it.</Text>}
    {props.value && !selectedExists && <Text size={1} muted>Choose another review; the site currently displays the first one.</Text>}
  </Stack>
}
