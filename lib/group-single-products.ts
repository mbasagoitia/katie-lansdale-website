import type {Product} from "@/types/product"

export type SingleGroup = {work: Product; movements: Product[]} | {single: Product}

/** Keep each piece and all of its movement listings in the same media section. */
export function partitionSinglesByMedia(products: Product[]) {
  const sections: {video: Product[]; audio: Product[]} = {video: [], audio: []}
  for (const group of groupSingleProducts(products)) {
    const members = "single" in group ? [group.single] : [group.work, ...group.movements]
    const isVideo = members.some((product) => product.recordings.some((recording) => recording.mediaType === "video"))
    sections[isVideo ? "video" : "audio"].push(...members)
  }
  return sections
}

/** Group only recordings actually included in the listed work, not other recordings of the same composition. */
export function groupSingleProducts(products: Product[]): SingleGroup[] {
  const works = products.filter((product) => product.productKind === "work")
  const assigned = new Set<string>()
  const children = new Map<string, Product[]>()
  for (const work of works) {
    const ids = new Set(work.recordings.map((recording) => recording._id))
    const matches = products.filter((product) => product.productKind === "recording" && !assigned.has(product._id) && product.recordings.length === 1 && ids.has(product.recordings[0]._id))
    matches.forEach((product) => assigned.add(product._id))
    children.set(work._id, matches)
  }
  const emitted = new Set<string>()
  return products.flatMap((product): SingleGroup[] => {
    const parent = works.find((work) => children.get(work._id)?.some((child) => child._id === product._id))
    const work = parent || (product.productKind === "work" ? product : undefined)
    if (work && ((children.get(work._id)?.length || 0) > 0 || work.recordings.length > 1)) {
      if (emitted.has(work._id)) return []
      emitted.add(work._id)
      return [{work, movements: children.get(work._id) || []}]
    }
    return [{single: product}]
  })
}
