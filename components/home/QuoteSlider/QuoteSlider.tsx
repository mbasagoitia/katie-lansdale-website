import styles from "./QuoteSlider.module.css";

const quotes = [
  {
    quote: "A stunning musician and wonderful soloist, communicating an infectious joy …a wonderful addition to the international music scene.",
    attribution: "Berliner Morgenpost",
  },
  {
    quote: "Katie Lansdale was a first-class soloist.",
    attribution: "Boston Globe",
  },
  {
    quote: "It was a remarkable evening—one in which the music seemed as it must have when played the very first time, perhaps from still-damp manuscript paper. It was that revealing. It was that good.",
    attribution: "Raleigh-Durham Spectator, review of Lansdale's performance of the solo Bach violin works",
  },
];
export type Quote = {quote: string; attribution?: string};

type QuoteSliderProps = {quotes?: Quote[]; activeIndex?: number; isVisible?: boolean};

export default function QuoteSlider({quotes: cmsQuotes, activeIndex = 0, isVisible = true}: QuoteSliderProps) {
  const displayQuotes = cmsQuotes?.length ? cmsQuotes : quotes;
  const activeQuote = displayQuotes[activeIndex % displayQuotes.length];

  return (
    <aside className={styles.quotePanel}>
      <div className={styles.quoteBox}>
        <figure>
          <div className={`${styles.quoteDecoration} ${styles.quoteTop}`} aria-hidden="true" />
          <div className={`${styles.quoteContent} ${isVisible ? styles.visible : ""}`}>
            <blockquote>“{activeQuote.quote}”</blockquote>
            {activeQuote.attribution ? <figcaption>— {activeQuote.attribution}</figcaption> : null}
          </div>
          <div className={`${styles.quoteDecoration} ${styles.quoteBottom}`} aria-hidden="true" />
        </figure>
      </div>
    </aside>
  );
}
