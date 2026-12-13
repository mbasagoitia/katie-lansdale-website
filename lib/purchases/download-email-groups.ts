import type {DigitalDownload} from "./digital-downloads"

const sameTitle = (first: string, second: string) => first.trim().toLocaleLowerCase() === second.trim().toLocaleLowerCase()

export function groupDownloadRecordings(download: DigitalDownload) {
  const groups = new Map<string, DigitalDownload["recordings"]>()
  for (const recording of download.recordings) {
    const title = download.productKind === "recording" ? "" : recording.workTitle || "Recordings"
    groups.set(title, [...(groups.get(title) || []), recording])
  }
  return [...groups].map(([title, recordings]) => ({
    title: sameTitle(title, download.productTitle) ? "" : title,
    recordings: recordings.map((recording) => ({
      ...recording,
      displayTitle: recordings.length === 1 && (sameTitle(recording.title, download.productTitle) || (Boolean(title) && sameTitle(recording.title, title))) ? "" : recording.title,
    })),
  }))
}
