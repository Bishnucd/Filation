import React, { useRef, useEffect, useState } from 'react';
import gsap from 'gsap';
import { categories } from './data/categories';
import { useCarousel } from './hooks/useCarousel';
import BackgroundScenes from './components/BackgroundScenes';
import CelestialLayer from './components/CelestialLayer';
import CategoryCard from './components/CategoryCard';

const getSignedOffset = (index, activeIndex, count) => {
  const raw = (index - activeIndex + count) % count;
  return raw > count / 2 ? raw - count : raw;
};

export default function App() {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const count = categories.length;
  const { activeIndex, navigate } = useCarousel(count, {
    autoPlayMs: 3000,
    isPaused: isSearchOpen,
  });
  const carouselRef = useRef(null);
  const ctxRef = useRef(null);

  useEffect(() => {
    const slots = carouselRef.current?.querySelectorAll('.category-slot');
    const spread = window.innerWidth < 768 ? 165 : 290;

    ctxRef.current = gsap.context(() => {
      if (!slots?.length) return;
      slots.forEach((slot, i) => {
        const offset = getSignedOffset(i, 0, count);
        const isCenter = offset === 0;
        const isNeighbor = Math.abs(offset) === 1;
        gsap.set(slot, {
          x: isCenter ? 0 : isNeighbor ? offset * spread : offset > 0 ? spread * 1.45 : -spread * 1.45,
          scale: isCenter ? 1 : isNeighbor ? 0.68 : 0.45,
          opacity: isCenter ? 1 : isNeighbor ? 0.8 : 0,
          zIndex: isCenter ? 10 : isNeighbor ? 5 : 1,
          pointerEvents: isCenter || isNeighbor ? 'auto' : 'none',
        });
      });
    }, carouselRef);

    return () => ctxRef.current?.revert();
  }, [count]);

  useEffect(() => {
    const slots = carouselRef.current?.querySelectorAll('.category-slot');
    if (!slots?.length || !ctxRef.current) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduced ? 0.15 : 0.55;
    const spread = window.innerWidth < 768 ? 165 : 290;

    ctxRef.current.add(() => {
      slots.forEach((slot, i) => {
        const offset = getSignedOffset(i, activeIndex, count);
        const isCenter = offset === 0;
        const isNeighbor = Math.abs(offset) === 1;

        gsap.to(slot, {
          x: isCenter ? 0 : isNeighbor ? offset * spread : offset > 0 ? spread * 1.45 : -spread * 1.45,
          scale: isCenter ? 1 : isNeighbor ? 0.68 : 0.45,
          opacity: isCenter ? 1 : isNeighbor ? 0.8 : 0,
          zIndex: isCenter ? 10 : isNeighbor ? 5 : 1,
          pointerEvents: isCenter || isNeighbor ? 'auto' : 'none',
          duration,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      });
    });
  }, [activeIndex, count]);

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
        {categories.map((category, index) => {
          const offset = getSignedOffset(index, activeIndex, count);
          const isActive = offset === 0;
          const isNeighbor = Math.abs(offset) === 1;

          return (
            <div
              key={category.id}
              onClick={() => {
                if (isNeighbor) navigate(offset, 'x');
              }}
              className={`category-slot absolute h-auto w-[78vw] max-w-[380px] will-change-transform ${
                isNeighbor ? 'cursor-pointer' : ''
              }`}
            >
              <CategoryCard category={category} isActive={isActive} />
            </div>
          );
        })}
      </main>
    </div>
  );
}
