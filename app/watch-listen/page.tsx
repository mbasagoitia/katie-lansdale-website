import type {Metadata} from "next"
import Image from "next/image"
import Link from "next/link"
import type {SanityImageSource} from "@sanity/image-url"
import AddToCartButton from "@/components/music/AddToCartButton"
import {RichTextContent} from "@/components/cms/PageContent"
import {getPageById, getPageMetadata} from "@/sanity/data/pages"
import {getProducts} from "@/sanity/data/products"
import {urlFor} from "@/sanity/lib/image"
import type {Product} from "@/types/product"
import styles from "./page.module.css"

export const revalidate = 60

export async function generateMetadata(): Promise<Metadata> {
  return getPageMetadata("page-watch-listen")
}

export default async function WatchListen() {
  const [products, page] = await Promise.all([getProducts(), getPageById("page-watch-listen")])
  const albums = orderProducts(products.filter((product) => product.productKind === "album"), page?.watchListenAlbums)
  const singles = orderProducts(products.filter((product) => product.productKind !== "album" && product.recordings.length === 1 && product.recordings[0]?.mediaType === "video"), page?.watchListenSingles)
  const singlesWithArtwork = singles.filter((product) => product.coverArt)
  const singlesWithoutArtwork = singles.filter((product) => !product.coverArt)

  return <div className={styles.page}>
    <header className={styles.intro}>
      <h1>{page?.title || "Watch / Listen"}</h1>
    </header>

    {page?.content?.length ? <div className={styles.cmsContent}><RichTextContent content={page.content} /></div> : null}

    <section className={styles.section}>
      {albums.length ? <div className={styles.albumFeatures}>{albums.map((product) => <AlbumFeature key={product._id} product={product} products={products} />)}</div> : <p className={styles.empty}>An album will appear here when it is available for purchase.</p>}
    </section>

    <section className={styles.section}>
      <SectionHeading title="Singles" />
      {singles.length === 0 ? <p className={styles.empty}>Singles will appear here when they are available for purchase.</p> : <>
        {singlesWithArtwork.length > 0 && <div className={styles.singleTiles}>{singlesWithArtwork.map((product) => <SingleTile key={product._id} product={product} />)}</div>}
        {singlesWithoutArtwork.length > 0 && <div className={styles.singleList}>{singlesWithoutArtwork.map((product) => <SingleListItem key={product._id} product={product} />)}</div>}
      </>}
    </section>
  </div>
}

function orderProducts(products: Product[], order?: Array<{_ref: string}>): Product[] {
  if (!order?.length) return products

  const productsById = new Map(products.map((product) => [product._id, product]))
  const ordered = order.flatMap(({_ref}) => {
    const product = productsById.get(_ref)
    return product ? [product] : []
  })
  const orderedIds = new Set(ordered.map((product) => product._id))

  return [...ordered, ...products.filter((product) => !orderedIds.has(product._id))]
}

function SectionHeading({title}: {title: string}) {
  return <div className={styles.sectionHeading}>
    <h2>{title}</h2>
  </div>
}

function AlbumFeature({product, products}: {product: Product; products: Product[]}) {
  const imageUrl = coverUrl(product, 1100, true)
  const albumHref = `/watch-listen/${product.slug.current}`

  return <article className={styles.albumFeature}>
    <Link href={albumHref} className={styles.albumCoverLink} aria-label={`View ${product.title} album details`}>
      <Cover product={product} imageUrl={imageUrl} sizes="(max-width: 700px) calc(100vw - 64px), 360px" fullArt />
    </Link>
    <div className={styles.albumContent}>
      <p className={styles.kind}>Album</p>
      <h3><Link href={albumHref}>{product.title}</Link></h3>
      <p className={styles.meta}>{releaseMeta(product)}</p>
      {product.shortDescription && <p className={styles.description}>{product.shortDescription}</p>}
      <p className={styles.trackCount}>{product.recordings.length} {product.recordings.length === 1 ? "recording" : "recordings"}</p>
      <Link href={albumHref} className={styles.albumDetailsLink}>View tracks &amp; previews <span aria-hidden="true">→</span></Link>
      <PurchaseAction product={product} replaceIds={products.filter((item) => item._id !== product._id && item.recordings.some((recording) => product.recordings.some((track) => track._id === recording._id))).map((item) => item._id)} />
    </div>
  </article>
}

function SingleTile({product}: {product: Product}) {
  const imageUrl = coverUrl(product, 780)
  const previewRecording = product.recordings.find(hasPreview)

  return <article className={styles.singleTile}>
    <Cover product={product} imageUrl={imageUrl} sizes="(max-width: 700px) calc(100vw - 64px), 280px" />
    <div className={styles.tileContent}>
      <div className={styles.tileDetails}>
        <h3>{product.title}</h3>
        <p className={styles.meta}>{releaseMeta(product)}</p>
      </div>
      {previewRecording ? <Preview recording={previewRecording} label="Play preview" compact /> : <p className={styles.noPreview}>Preview coming soon</p>}
      <PurchaseAction product={product} compact />
    </div>
  </article>
}

function SingleListItem({product}: {product: Product}) {
  const previewRecording = product.recordings.find(hasPreview)
  const isVideo = previewRecording?.mediaType === "video"

  return <article className={`${styles.listItem} ${isVideo ? styles.listItemVideo : ""}`}>
    <div className={styles.listDetails}>
      <h3>{product.title}</h3>
      <p className={styles.meta}>{releaseMeta(product)}</p>
      {product.shortDescription && <p className={styles.description}>{product.shortDescription}</p>}
    </div>
    <div className={styles.listPreview}>{previewRecording ? <Preview recording={previewRecording} label="Play preview" compact /> : <p className={styles.noPreview}>Preview coming soon</p>}</div>
    <PurchaseAction product={product} compact />
  </article>
}

function Cover({product, imageUrl, sizes, fullArt = false}: {product: Product; imageUrl: string | null; sizes: string; fullArt?: boolean}) {
  return <div className={styles.cover}>
    {imageUrl ? <Image src={imageUrl} alt={`Cover art for ${product.title}`} fill sizes={sizes} className={`${styles.coverImage} ${fullArt ? styles.coverImageFull : ""}`} /> : <div className={styles.coverPlaceholder} aria-hidden="true"><span>{product.productKind === "album" ? "Album" : "Single"}</span></div>}
  </div>
}

function PurchaseAction({product, compact = false, replaceIds = []}: {product: Product; compact?: boolean; replaceIds?: string[]}) {
  return <div className={`${styles.purchaseAction} ${compact ? styles.purchaseActionCompact : ""}`}>
    <div><strong>${product.price.toFixed(2)}</strong><span>{deliveryLabel()}</span></div>
    <AddToCartButton product={{id: product._id, title: product.title, price: product.price, mediaTypes: [...new Set(product.recordings.map((recording) => recording.mediaType))]}} replaceIds={replaceIds} />
  </div>
}

function Preview({recording, label, compact = false}: {recording: Product["recordings"][number]; label: string; compact?: boolean}) {
  const path = recording.mediaType === "video" ? recording.previewVideo : recording.previewAudio
  const url = path ? publicPreviewUrl(recording.mediaType, path) : null
  if (!url) return null

  return <div className={`${styles.preview} ${compact ? styles.previewCompact : ""}`}>
    <p>{label}</p>
    {recording.mediaType === "video"
      ? <video className={styles.video} controls preload="metadata" poster={recording.previewPoster} src={url}>Your browser does not support video previews.</video>
      : <audio className={styles.audio} controls preload="metadata" src={url}>Your browser does not support audio previews.</audio>}
  </div>
}

function coverUrl(product: Product, width: number, preserveFullArt = false): string | null {
  if (!product.coverArt) return null
  const image = urlFor(product.coverArt as SanityImageSource).width(width)
  return preserveFullArt ? image.url() : image.height(width).fit("crop").url()
}

function hasPreview(recording: Product["recordings"][number]): boolean {
  return Boolean(recording && (recording.mediaType === "video" ? recording.previewVideo : recording.previewAudio))
}

function releaseMeta(product: Product): string {
  if (product.productKind !== "album") {
    const composer = product.work?.composer?.name || product.recordings.at(0)?.work?.composer?.name
    return displayComposer(composer)
  }

  const artist = product.album?.artist || product.recordings.at(0)?.artist || "Katie Lansdale"
  const year = product.album?.yearReleased || product.recordings[0]?.yearReleased
  return [artist, year].filter(Boolean).join(" · ")
}

function displayComposer(name?: string): string {
  return name === "Johann Sebastian Bach" ? "J.S. Bach" : name || ""
}

function publicPreviewUrl(mediaType: "audio" | "video", path: string): string | null {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!baseUrl) return null
  const bucket = mediaType === "video" ? "video-previews" : "audio-previews"
  const encodedPath = path.split("/").map(encodeURIComponent).join("/")
  return `${baseUrl.replace(/\/$/, "")}/storage/v1/object/public/${bucket}/${encodedPath}`
}

function deliveryLabel(): string {
  return "Digital download"
}
