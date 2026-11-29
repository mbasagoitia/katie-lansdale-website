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
  quoteLeftClassName: string;
  quoteRightClassName: string;
};

export default function HomeHero({
  photos,
  quotes,
  quoteWrapperClassName,
  quoteLeftClassName,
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
      // The quote follows the photo by a fraction of the fade so the motion
      // feels organic, but both are fully transparent before the sides swap.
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

  const photoOnLeft = step % 2 === 0;

  return <>
    <PhotoSlider photos={photos} activeIndex={step} isVisible={photoVisible} side={photoOnLeft ? "left" : "right"} />
    <div className={`${quoteWrapperClassName} ${photoOnLeft ? quoteRightClassName : quoteLeftClassName}`}>
      <QuoteSlider quotes={quotes} activeIndex={step} isVisible={quoteVisible} />
    </div>
  </>;
}
