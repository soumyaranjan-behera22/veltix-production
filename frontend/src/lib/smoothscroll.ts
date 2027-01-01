export const scrollToSection = (
  selector: string,
  offset = -80
) => {
  const element = document.querySelector<HTMLElement>(selector);

  if (!element) return;

  // A section can ask for its own stopping point with data-offset.
  const stop = element.dataset.offset ? Number(element.dataset.offset) : offset;

  // @ts-ignore
  if (window.lenis) {
    // @ts-ignore
    window.lenis.scrollTo(element, {
      offset: stop,
      duration: 1.2,
      immediate: false,
    });
  } else {
    element.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }
};
