"use client";

import {useEffect, useState} from "react";
import PhotoSlider, {type Photo} from "../PhotoSlider/PhotoSlider";
import QuoteSlider, {type Quote} from "../QuoteSlider/QuoteSlider";

const displayDuration = 12000;
const fadeDuration = 850;
const fadeStagger = 140;
const sideSwitchDelay = fadeDuration + fadeStagger + 30;
const cycleDuration = displayDuration + sideSwitchDelay + fadeStagger;

type HomeHeroProps = {
  photos?: Photo[];
  quotes?: Quote[];
  quoteWrapperClassName: string;
  quoteRightClassName: string;
};

export default function HomeHero({
  photos,
  quotes,
  quoteWrapperClassName,
  quoteRightClassName,
}: HomeHeroProps) {
  const [step, setStep] = useState(0);
  const [photoVisible, setPhotoVisible] = useState(true);
  const [quoteVisible, setQuoteVisible] = useState(true);

  useEffect(() => {
    const timeouts = new Set<number>();
    let cycleTimeout: number | undefined;

    const schedule = (callback: () => void, delay: number) => {
      const timeout = window.setTimeout(() => {
        timeouts.delete(timeout);
        callback();
      }, delay);
      timeouts.add(timeout);
    };

    const advance = () => {
      // Keep the quote slightly behind the photo for a natural transition.
      setPhotoVisible(false);
      schedule(() => setQuoteVisible(false), fadeStagger);
      schedule(() => {
        setStep((current) => current + 1);
        setPhotoVisible(true);
      }, sideSwitchDelay);
      schedule(() => setQuoteVisible(true), sideSwitchDelay + fadeStagger);
      cycleTimeout = window.setTimeout(advance, cycleDuration);
    };

    cycleTimeout = window.setTimeout(advance, displayDuration);

    return () => {
      if (cycleTimeout) window.clearTimeout(cycleTimeout);
      timeouts.forEach((timeout) => window.clearTimeout(timeout));
    };
  }, []);

  return <>
    <PhotoSlider photos={photos} activeIndex={step} isVisible={photoVisible} side="left" />
    <div className={`${quoteWrapperClassName} ${quoteRightClassName}`}>
      <QuoteSlider quotes={quotes} activeIndex={step} isVisible={quoteVisible} />
    </div>
  </>;
}
