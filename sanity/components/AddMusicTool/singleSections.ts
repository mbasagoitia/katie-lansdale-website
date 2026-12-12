import type {MusicLibraryItem} from "./types"

export function groupSinglesByMedia(items: MusicLibraryItem[]) {
  const groups = new Map<string, MusicLibraryItem[]>()
  for (const item of items) {
    const key = item.work?._id || item._id
    groups.set(key, [...(groups.get(key) || []), item])
  }
  const sections: Record<"video" | "audio" | "other", MusicLibraryItem[]> = {video: [], audio: [], other: []}
  for (const group of groups.values()) {
    const section = group.some((item) => item.mediaType === "video") ? "video" : group.some((item) => item.mediaType === "audio") ? "audio" : "other"
    sections[section].push(...group)
  }
  return sections
}
