import Image from "next/image";
import styles from "./PhotoSlider.module.css";

const photos = [
  {src: "/images/headshots/headshot-1.jpg", alt: "headshot"},
  {src: "/images/headshots/headshot-2.JPG", alt: "headshot with violin"},
];
export type Photo = {src: string; alt?: string};

type PhotoSliderProps = {photos?: Photo[]; activeIndex?: number; isVisible?: boolean; side?: "left" | "right"};

export default function PhotoSlider({photos: cmsPhotos, activeIndex = 0, isVisible = true, side: requestedSide}: PhotoSliderProps) {
  const displayPhotos = cmsPhotos?.length ? cmsPhotos : photos;
  const displayedIndex = activeIndex % displayPhotos.length;
  const activePhoto = displayPhotos[displayedIndex];
  const side = requestedSide === "left" ? styles.left : requestedSide === "right" ? styles.right : displayedIndex % 2 === 0 ? styles.left : styles.right;

  return (
    <div className={styles.photoSlider}>
      <div className={`${styles.photoViewport} ${side === styles.left ? styles.gradientLeft : styles.gradientRight}`}>
        <div className={`${styles.photoFrame} ${side} ${isVisible ? styles.visible : ""}`}>
          <Image
            className={styles.photo}
            src={activePhoto.src}
            alt={activePhoto.alt || "Katie Lansdale"}
            fill
            sizes="(max-width: 1099px) 100vw, 35vw"
            priority
          />
        </div>
      </div>
    </div>
  );
}
