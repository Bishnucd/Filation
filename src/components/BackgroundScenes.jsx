import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { categories } from '../data/categories';

export default function BackgroundScenes({ activeIndex }) {
  const containerRef = useRef(null);
  const ctxRef = useRef(null);
  const prevIndexRef = useRef(activeIndex);
  const zCounterRef = useRef(1);

  useEffect(() => {
    const preloaded = categories.map((category) => {
      const img = new Image();
      img.src = category.background;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
      return img;
    });

    const scenes = containerRef.current?.querySelectorAll('.bg-scene');
    ctxRef.current = gsap.context(() => {
      if (scenes?.length) {
        scenes.forEach((scene, i) => {
          gsap.set(scene, {
            opacity: i === 0 ? 1 : 0,
            zIndex: i === 0 ? 1 : 0,
            scale: 1,
            force3D: true,
          });
        });
      }
    }, containerRef);

    return () => {
      preloaded.forEach((img) => {
        img.src = '';
      });
      ctxRef.current?.revert();
    };
  }, []);

  useEffect(() => {
    const prevIndex = prevIndexRef.current;
    prevIndexRef.current = activeIndex;

    const scenes = containerRef.current?.querySelectorAll('.bg-scene');
    if (!scenes?.length || !ctxRef.current || prevIndex === activeIndex) return;

    const nextScene = scenes[activeIndex];
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduced ? 0.15 : 0.75;
    const topZ = ++zCounterRef.current;

    // Never snap outgoing layers mid-flight; layer incoming cleanly on top using GPU-only properties
    gsap.killTweensOf(nextScene);
    gsap.set(nextScene, {
      zIndex: topZ,
      opacity: 0,
      scale: reduced ? 1 : 1.035,
      force3D: true,
    });

    gsap.to(nextScene, {
      opacity: 1,
      scale: 1,
      duration,
      ease: 'power2.out',
      force3D: true,
      overwrite: 'auto',
      onComplete: () => {
        // Only hide scenes strictly underneath if this scene is still the top layer
        if (zCounterRef.current === topZ) {
          scenes.forEach((scene, i) => {
            if (i !== activeIndex) {
              gsap.set(scene, { opacity: 0, zIndex: 0, scale: 1 });
            }
          });
        }
      },
    });
  }, [activeIndex]);

  return (
    <div ref={containerRef} className="fixed inset-0 z-0 overflow-hidden bg-black" aria-hidden="true">
      {categories.map((category) => (
        <img
          key={category.id}
          src={category.background}
          alt={category.title}
          decoding="async"
          className="bg-scene absolute inset-0 h-full w-full object-cover object-center will-change-[transform,opacity]"
          draggable={false}
        />
      ))}
    </div>
  );
}
