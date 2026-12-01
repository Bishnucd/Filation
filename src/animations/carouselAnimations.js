import gsap from 'gsap';

export const animateCarousel = (container, activeIndex) => {
  const cards = container.querySelectorAll('.category-card');
  const ctx = gsap.context(() => {
    cards.forEach((card, i) => {
      const offset = (i - activeIndex + 10) % 10;
      const normalizedOffset = offset > 5 ? offset - 10 : offset;

      gsap.to(card, {
        x: `${normalizedOffset * 110}%`,
        scale: normalizedOffset === 0 ? 1 : 0.8,
        zIndex: normalizedOffset === 0 ? 10 : 5,
        opacity: Math.abs(normalizedOffset) > 1 ? 0 : 1,
        duration: 0.6,
        ease: 'power3.out',
        transformPerspective: 1000,
        rotateY: normalizedOffset * -20,
      });
    });
  }, container);
  return ctx;
};
