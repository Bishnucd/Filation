import React, { useRef, useEffect, useState } from 'react';
import gsap from 'gsap';
import { categories } from './data/categories';
import { useCarousel } from './hooks/useCarousel';
import BackgroundScenes from './components/BackgroundScenes';
import CelestialLayer from './components/CelestialLayer';
import CategoryCard from './components/CategoryCard';

export default function App() {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const { activeIndex, lastMove } = useCarousel(categories.length, {
    autoPlayMs: 3000,
    isPaused: isSearchOpen,
  });
  const carouselRef = useRef(null);
  const ctxRef = useRef(null);
  const prevIndexRef = useRef(activeIndex);

  useEffect(() => {
    const cards = carouselRef.current?.querySelectorAll('.category-card');
    ctxRef.current = gsap.context(() => {
      if (cards?.length) {
        cards.forEach((card, i) => {
          gsap.set(card, {
            opacity: i === 0 ? 1 : 0,
            scale: i === 0 ? 1 : 0.92,
            x: 0,
            y: 0,
            pointerEvents: i === 0 ? 'auto' : 'none',
          });
        });
      }
    }, carouselRef);

    return () => ctxRef.current?.revert();
  }, []);

  useEffect(() => {
    const prevIndex = prevIndexRef.current;
    prevIndexRef.current = activeIndex;

    const cards = carouselRef.current?.querySelectorAll('.category-card');
    if (!cards?.length || !ctxRef.current || prevIndex === activeIndex) return;

    const outgoing = cards[prevIndex];
    const incoming = cards[activeIndex];
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduced ? 0.15 : 0.45;
    const distance = reduced ? 20 : 110;

    ctxRef.current.add(() => {
      if (outgoing) {
        gsap.to(outgoing, {
          opacity: 0,
          scale: 0.92,
          x: lastMove.axis === 'x' ? lastMove.direction * -distance : 0,
          y: lastMove.axis === 'y' ? lastMove.direction * -distance : 0,
          duration,
          ease: 'power2.inOut',
          pointerEvents: 'none',
          overwrite: 'auto',
        });
      }

      gsap.fromTo(
        incoming,
        {
          opacity: 0,
          scale: 0.92,
          x: lastMove.axis === 'x' ? lastMove.direction * distance : 0,
          y: lastMove.axis === 'y' ? lastMove.direction * distance : 0,
        },
        {
          opacity: 1,
          scale: 1,
          x: 0,
          y: 0,
          duration,
          ease: 'power2.out',
          pointerEvents: 'auto',
          overwrite: 'auto',
        }
      );
    });
  }, [activeIndex, lastMove]);

  return (
    <div className="relative h-screen w-full overflow-hidden bg-black">
      <BackgroundScenes activeIndex={activeIndex} />
      <CelestialLayer
        activeIndex={activeIndex}
        isSearchOpen={isSearchOpen}
        setIsSearchOpen={setIsSearchOpen}
      />

      <main
        ref={carouselRef}
        className="relative z-10 flex h-full w-full items-center justify-center perspective-[2000px]"
      >
        {categories.map((category) => (
          <div
            key={category.id}
            className="category-card absolute h-auto w-[85vw] max-w-[400px] will-change-transform"
          >
            <CategoryCard category={category} />
          </div>
        ))}
      </main>
    </div>
  );
}
