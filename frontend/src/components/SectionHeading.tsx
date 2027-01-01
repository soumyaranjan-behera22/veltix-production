import { useState } from "react";
import { useReducedMotion } from "framer-motion";
import ScrollReveal from "@/components/ScrollReveal";

// One heading component for every section, so the scroll reveal is
// identical everywhere and tuned in one place.
// The words finish just before the heading reaches the middle of the screen. Phones get
// a longer run, because one swipe covers much more of the page there.
// className styles the heading text itself (size, weight, colour, spacing).
export default function SectionHeading({
  children,
  className = "",
}: {
  children: string;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const [phone] = useState(() => window.matchMedia("(max-width: 1023px)").matches);
  const end = phone ? "bottom 54%" : "bottom 56%";

  // People who turn on "reduce motion" get a plain, sharp heading.
  if (reduceMotion) {
    return <h2 className={className}>{children}</h2>;
  }

  return (
    <ScrollReveal
      baseOpacity={0.1}
      baseRotation={3}
      blurStrength={4}
      rotationEnd={end}
      wordAnimationStart={phone ? "top 88%" : "top 82%"}
      wordAnimationEnd={end}
      scrub={0.2} // eases behind the finger instead of jumping with it
      textClassName={className}
    >
      {children}
    </ScrollReveal>
  );
}