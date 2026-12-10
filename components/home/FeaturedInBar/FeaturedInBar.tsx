import Image from "next/image";
import {externalUrl} from "@/lib/external-url";
import styles from "./FeaturedInBar.module.css";

type FeaturedItem = {name: string; src: string; url?: string; className?: string};

const defaultItems: FeaturedItem[] = [
  {name: "Strings Magazine", src: "/images/logos/strings-logo-black.png", className: styles.strings},
  {name: "American String Teachers Association", src: "/images/logos/asta-logo-black.png", className: styles.asta},
  {name: "Suzuki Association of the Americas", src: "/images/logos/saa-logo-black.png", className: styles.suzuki},
];

// Match the actual images, so replacing a logo in the CMS resets to the default sizing.
function logoSizeClass(src: string): string {
  if (src.includes("ee56c32caf054a2acb9ea811412b77a48359594e") || src === "/images/logos/strings-logo-black.png") return styles.strings;
  if (src.includes("277e948e08cda79b27c92d3db62470be7404396c") || src === "/images/logos/saa-logo-black.png") return styles.suzuki;
  return "";
}

export default function FeaturedInBar({items}: {items?: FeaturedItem[]}) {
  const displayItems = items?.length ? items : defaultItems;
  return (
    <section className={styles.wrapper}>
      <div className={styles.heading}>
        <div className={styles.line} />
        <span>FEATURED IN</span>
        <div className={styles.line} />
      </div>
      <div className={styles.logos}>
        {displayItems.map((item) => {
          const href = externalUrl(item.url);
          const image = <Image src={item.src} alt={item.name} width={320} height={180} />;
          const className = `${styles.logo} ${logoSizeClass(item.src)}`;
          return href ? <a key={item.name} href={href} target="_blank" rel="noopener noreferrer" className={className}>{image}</a> : <div key={item.name} className={className}>{image}</div>;
        })}
      </div>
    </section>
  );
}
