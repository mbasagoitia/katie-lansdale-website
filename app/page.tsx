import type {SanityImageSource} from "@sanity/image-url"
import styles from "./page.module.css"
import HomeHero from "@/components/home/HomeHero/HomeHero"
import FeatureReveal from "@/components/home/FeatureReveal"
import FeaturedInBar from "@/components/home/FeaturedInBar/FeaturedInBar"
import {getPageById} from "@/sanity/data/pages"
import {urlFor} from "@/sanity/lib/image"
import Image from "next/image"
import Link from "@/components/ui/page-transition/TransitionLink"
import {normalizeReviewDisplay} from "@/lib/review-display"
import {Fragment} from "react"
import {externalUrl} from "@/lib/external-url"

export const revalidate = 60

export default async function Home() {
  const page = await getPageById("page-home")
  const gallery = page?.gallery?.flatMap((image) => image.asset ? [{src: urlFor(image as SanityImageSource).width(1100).url(), alt: image.alt}] : [])
  const quotes = page?.quotes ? normalizeReviewDisplay(page.quotes.map((quote) => ({quote: quote.quote, attribution: quote.attribution}))) : undefined
  const featuredIn = page?.featuredIn?.flatMap((item) => item.image?.asset ? [{name: item.name, url: item.url, src: urlFor(item.image as SanityImageSource).width(640).fit("max").url()}] : [])
  const features = page?.homeFeatures?.map((feature) => ({...feature, image: feature.image?.asset ? urlFor(feature.image as SanityImageSource).width(1400).url() : "", alt: feature.image?.alt || ""})) ?? [
    {_key: "solo", title: "Solo Performer", label: "About Katie", href: "/about", image: "/images/home-features/solo.jpg", alt: ""},
    {_key: "trio", title: "Chamber Musician", label: "Lions Gate Trio", href: "/lions-gate-trio", image: "/images/home-features/trio-high-resolution.webp", alt: ""},
    {_key: "leader", title: "Artistic Leader", label: "Projects and Affiliations", href: "/projects-and-affiliations", image: "/images/home-features/artistic-leader.jpg", alt: ""},
  ]

  return <section className={styles.hero} data-home-redesign>
    <div className={styles.firstScreen}>
    <div className={styles.stoneStrip} aria-hidden="true" />
    <div className={styles.visualStage}>
      <HomeHero
        photos={gallery}
        quotes={quotes}
        quoteWrapperClassName={styles.quoteWrapper}
        quoteRightClassName={styles.quoteOnRight}
      />
    </div>
    </div>
    <div className={styles.features}>
      {features.map((feature, index) => { const rawHref = feature.href?.trim(); const href = rawHref?.startsWith("/") && !rawHref.startsWith("//") && !rawHref.includes("\\") ? rawHref : externalUrl(rawHref); return <Fragment key={feature._key}><FeatureReveal className={`${styles.feature} ${index % 2 ? styles.featureReversed : ""}`}>
        <div className={styles.featureCopy}>
          <h2>{feature.title}</h2>
          {href && feature.label?.trim() && (href.startsWith("/") ? <Link href={href}>{feature.label.trim()} <span aria-hidden="true">→︎</span></Link> : <a href={href}>{feature.label.trim()} <span aria-hidden="true">→︎</span></a>)}
        </div>
        <div className={styles.featureImage}>{feature.image && <Image src={feature.image} alt={feature.alt} fill sizes="(max-width: 700px) 100vw, 50vw" />}</div>
      </FeatureReveal>{index === 0 && <FeatureReveal as="div" className={styles.featuredReveal}><FeaturedInBar items={featuredIn} /></FeatureReveal>}</Fragment>})}
      {features.length === 0 && <FeatureReveal as="div" className={styles.featuredReveal}><FeaturedInBar items={featuredIn} /></FeatureReveal>}
    </div>
  </section>
}
