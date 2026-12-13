export function creditLabels(composers: Array<string | undefined>, performers: Array<string | undefined>) {
  const unique = (values: Array<string | undefined>) => [...new Set(values.map((value) => value?.trim()).filter((value): value is string => Boolean(value)))]
  const composerNames = unique(composers)
  const performerNames = unique(performers)
  return [
    ...(composerNames.length ? [`${composerNames.length === 1 ? "Composer" : "Composers"}: ${composerNames.join(", ")}`] : []),
    ...(performerNames.length ? [`${performerNames.length === 1 ? "Performer" : "Performers"}: ${performerNames.join(", ")}`] : []),
  ]
}
