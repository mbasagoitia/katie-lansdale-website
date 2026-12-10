export type SanityImage = {
  _type?: "image"
  alt?: string
  asset?: {
    _id?: string
    url?: string
    metadata?: {
      lqip?: string
      dimensions?: {
        width?: number
        height?: number
      }
    }
  }
}

export type PageQuote = {
  _key: string
  quote: string
  attribution?: string
}

export type FeaturedInItem = {
  _key: string
  name: string
  url?: string
  image?: SanityImage
}

export type HomeFeature = {_key: string; title: string; label?: string; href?: string; image?: SanityImage}

export type TrioMember = {
  _key: string
  name: string
  instrument: string
}

export type AboutBiographySection = {
  _key: string
  heading: string
  content: string
}

export type TrioNewsItem = {
  _key: string
  title: string
  description?: string
  image?: SanityImage
  linkUrl?: string
}

export type TrioRecording = {
  _key: string
  title: string
  composer?: string
  albumName?: string
  coverArt?: SanityImage
  audioFile?: {asset?: {url?: string}}
}

export type TrioEvent = {
  _key: string
  date: string
  expirationMode?: "expire" | "never"
  expirationAt?: string
  archivedAt?: string
  title: string
  venue?: string
  location?: string
  description?: string
  image?: SanityImage
  imageUrl?: string
  imageAlt?: string
  imagePosition?: string
  url?: string
}

export type ProjectCard = {
  _key: string
  title: string
  category?: string
  description?: string
  image?: SanityImage
  details?: string
  contentAction?: "details" | "link" | "none"
  imageUrl?: string
  imagePosition?: string
  linkUrl?: string
  linkLabel?: string
}

export type DonationOption = {
  _key: string
  title: string
  organization?: string
  description?: string
  donationUrl?: string
  linkLabel?: string
  qrCode?: SanityImage
  qrCodeMode?: "automatic" | "custom" | "none"
}

export type PublicationEntry = {
  _key: string
  title: string
  publication?: string
  date?: string
  subtitle?: string
  collaborators?: string
  description?: string
  images?: Array<SanityImage & {_key: string; caption?: string}>
}

export type PresentationEntry = {
  _key: string
  title: string
  event?: string
  date?: string
  description?: string
  images?: Array<SanityImage & {_key: string; caption?: string}>
}

export type HonorEntry = {
  _key: string
  title: string
  organization?: string
  date?: string
  description?: string
}

export type PressPhoto = {
  _key: string
  image?: SanityImage
  label?: string
}

export type CmsReview = {
  _key: string
  quote: string
  attribution: string
}

export type ProductReference = {
  _key: string
  _ref: string
}

export type CmsPage = {
  _id: string
  title?: string
  aboutTagline?: string
  excerpt?: string
  heroImage?: SanityImage
  heroImagePosition?: string
  aboutIntroduction?: TypedObject[]
  aboutBiographySections?: AboutBiographySection[]
  content?: TypedObject[]
  gallery?: Array<SanityImage & {_key: string}>
  quotes?: PageQuote[]
  featuredIn?: FeaturedInItem[]
  homeFeatures?: HomeFeature[]
  trioMembers?: TrioMember[]
  trioAboutHeading?: string
  trioStatement?: string
  trioNewsItems?: TrioNewsItem[]
  trioNews?: TypedObject[]
  trioNewsHeading?: string
  trioNewsImage?: SanityImage
  trioNewsLink?: string
  trioRecordings?: TrioRecording[]
  trioEvents?: TrioEvent[]
  trioWebsiteUrl?: string
  trioCtaText?: string
  projectCards?: ProjectCard[]
  donationOptions?: DonationOption[]
  contactImage?: SanityImage
  contactImagePosition?: string
  contactFormHeading?: string
  publications?: PublicationEntry[]
  presentations?: PresentationEntry[]
  honors?: HonorEntry[]
  pressKitShortBio?: string
  pressKitLongBio?: TypedObject[]
  pressKitPhotos?: PressPhoto[]
  reviews?: CmsReview[]
  featuredReviewKey?: string
  selectedReviewKeys?: string[]
  selectedReviews?: CmsReview[]
  pressKitContactDescription?: string
  watchListenAlbums?: ProductReference[]
  watchListenSingles?: ProductReference[]
  watchListenAudioSingles?: ProductReference[]
  seoTitle?: string
  seoDescription?: string
}

export type SiteSettings = {
  siteTitle?: string
  tagline?: string
  copyright?: string
  seoTitle?: string
  seoDescription?: string
  backgroundImage?: SanityImage
}
import type {TypedObject} from "@portabletext/types"
