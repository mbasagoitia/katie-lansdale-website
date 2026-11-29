import {type StringInputProps, useFormValue} from "sanity"

export default function QrCodeModeInput(props: StringInputProps) {
  const parent = useFormValue(props.path.slice(0, -1)) as {qrCode?: {asset?: unknown}} | undefined
  const value = props.value ?? (parent?.qrCode?.asset ? "custom" : "automatic")

  return props.renderDefault({...props, value})
}
