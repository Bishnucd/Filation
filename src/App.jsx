import React, { useRef, useEffect, useState, useCallback } from 'react';
import gsap from 'gsap';
import { categories } from './data/categories';
import { useCarousel } from './hooks/useCarousel';
import BackgroundScenes from './components/BackgroundScenes';
import CelestialLayer from './components/CelestialLayer';
import CategoryCard from './components/CategoryCard';
import CategoryWorkspace from './components/CategoryWorkspace';

const getSignedOffset = (index, activeIndex, count) => {
  const raw = (index - activeIndex + count) % count;
  return raw > count / 2 ? raw - count : raw;
};

const getSlotTransform = (offset, spacing) => {
  const abs = Math.abs(offset);
  if (abs === 0) {
    return { x: 0, scale: 1, opacity: 1, zIndex: 20 };
  }
  if (abs === 1) {
    return { x: offset * spacing, scale: 0.56, opacity: 0.88, zIndex: 15 };
  }
  if (abs === 2) {
    return { x: offset * (spacing * 0.86), scale: 0.4, opacity: 0.65, zIndex: 12 };
  }
  if (abs === 3) {
    return { x: offset * (spacing * 0.78), scale: 0.3, opacity: 0.42, zIndex: 10 };
  }
  if (abs === 4) {
    return { x: offset * (spacing * 0.72), scale: 0.24, opacity: 0.25, zIndex: 8 };
  }
  return { x: offset * (spacing * 0.68), scale: 0.2, opacity: 0.14, zIndex: 6 };
};

export default function App() {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  // Browser-session Safe Space: persists across back/close within open tab, auto-clears when tab/browser closes
  const [safeSpaceByCat, setSafeSpaceByCat] = useState({});
  const safeSpaceRef = useRef({});
  safeSpaceRef.current = safeSpaceByCat;

  const count = categories.length;
  const { activeIndex, navigate } = useCarousel(count, {
    autoPlayMs: 3000,
    isPaused: isSearchOpen || Boolean(selectedCategory),
    isDisabled: Boolean(selectedCategory),
  });
  const carouselRef = useRef(null);
  const ctxRef = useRef(null);
  const prevIndexRef = useRef(activeIndex);

  const addFileToSafeSpace = useCallback((categoryId, file) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
    setSafeSpaceByCat((prev) => ({
      ...prev,
      [categoryId]: [...(prev[categoryId] || []), { id, file, previewUrl }],
    }));
    return id;
  }, []);

  const removeFileFromSafeSpace = useCallback((categoryId, fileId) => {
    setSafeSpaceByCat((prev) => {
      const list = prev[categoryId] || [];
      const target = list.find((item) => item.id === fileId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return {
        ...prev,
        [categoryId]: list.filter((item) => item.id !== fileId),
      };
    });
  }, []);

  // Revoke all Safe Space object URLs when the website/tab unmounts
  useEffect(() => {
    return () => {
      Object.values(safeSpaceRef.current).forEach((list) => {
        list.forEach((item) => {
          if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        });
      });
    };
  }, []);

  useEffect(() => {
    const slots = carouselRef.current?.querySelectorAll('.category-slot');
    const spacing = window.innerWidth < 768 ? 165 : 275;

    ctxRef.current = gsap.context(() => {
      if (!slots?.length) return;
      slots.forEach((slot, i) => {
        const offset = getSignedOffset(i, 0, count);
        const target = getSlotTransform(offset, spacing);
        gsap.set(slot, {
          ...target,
          pointerEvents: 'auto',
        });
      });
    }, carouselRef);

    return () => ctxRef.current?.revert();
  }, [count]);

  useEffect(() => {
    const prevIndex = prevIndexRef.current;
    prevIndexRef.current = activeIndex;

    const slots = carouselRef.current?.querySelectorAll('.category-slot');
    if (!slots?.length || !ctxRef.current || prevIndex === activeIndex) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduced ? 0.12 : 0.45;
    const spacing = window.innerWidth < 768 ? 165 : 275;

    ctxRef.current.add(() => {
      slots.forEach((slot, i) => {
        const prevOffset = getSignedOffset(i, prevIndex, count);
        const newOffset = getSignedOffset(i, activeIndex, count);
        const target = getSlotTransform(newOffset, spacing);

        if (Math.abs(newOffset - prevOffset) > count / 2) {
          gsap.set(slot, {
            x: target.x + (newOffset > 0 ? 120 : -120),
            opacity: 0,
            scale: target.scale,
            zIndex: target.zIndex,
          });
        }

        gsap.to(slot, {
          ...target,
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

          return (
            <div
              key={category.id}
              onClick={() => {
                if (isActive) {
                  setSelectedCategory(category);
                } else {
                  navigate(offset);
                }
              }}
              className={`category-slot absolute h-auto cursor-pointer will-change-transform ${
                isActive ? 'w-[78vw] max-w-[380px]' : 'w-28 md:w-32'
              }`}
            >
              <CategoryCard category={category} isActive={isActive} />
            </div>
          );
        })}
      </main>

      {selectedCategory && (
        <CategoryWorkspace
          category={selectedCategory}
          safeFiles={safeSpaceByCat[selectedCategory.id] || []}
          onAddFile={(file) => addFileToSafeSpace(selectedCategory.id, file)}
          onRemoveFile={(fileId) => removeFileFromSafeSpace(selectedCategory.id, fileId)}
          onClose={() => setSelectedCategory(null)}
        />
      )}
    </div>
  );
}
