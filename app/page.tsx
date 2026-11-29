import type {SanityImageSource} from "@sanity/image-url"
import styles from "./page.module.css"
import HomeHero from "@/components/home/HomeHero/HomeHero"
import FeaturedInBar from "@/components/home/FeaturedInBar/FeaturedInBar"
import {getPageById} from "@/sanity/data/pages"
import {urlFor} from "@/sanity/lib/image"

export const revalidate = 60

export default async function Home() {
  const page = await getPageById("page-home")
  const gallery = page?.gallery?.flatMap((image) => image.asset ? [{src: urlFor(image as SanityImageSource).width(1100).url(), alt: image.alt}] : [])
  const quotes = page?.quotes?.map((quote) => ({quote: quote.quote, attribution: quote.attribution}))
  const featuredIn = page?.featuredIn?.flatMap((item) => item.image?.asset ? [{name: item.name, url: item.url, src: urlFor(item.image as SanityImageSource).width(640).fit("max").url()}] : [])

  return <section className={styles.hero}>
    <div className={styles.visualStage}>
      <HomeHero
        photos={gallery}
        quotes={quotes}
        quoteWrapperClassName={styles.quoteWrapper}
        quoteLeftClassName={styles.quoteOnLeft}
        quoteRightClassName={styles.quoteOnRight}
      />
    </div>
    <FeaturedInBar items={featuredIn} />
  </section>
}
