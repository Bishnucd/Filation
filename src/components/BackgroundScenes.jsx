import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { categories } from '../data/categories';

export default function BackgroundScenes({ activeIndex }) {
  const containerRef = useRef(null);
  const ctxRef = useRef(null);
  const prevIndexRef = useRef(activeIndex);

  useEffect(() => {
    const preloaded = categories.map((category) => {
      const img = new Image();
      img.src = category.background;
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
            filter: 'blur(0px)',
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
    const duration = reduced ? 0.2 : 1.0;

    ctxRef.current.add(() => {
      scenes.forEach((scene, i) => {
        if (i !== prevIndex && i !== activeIndex) {
          gsap.set(scene, { zIndex: 0, opacity: 0, scale: 1, filter: 'blur(0px)' });
        }
      });

      gsap.set(scenes[prevIndex], { zIndex: 1, opacity: 1, scale: 1, filter: 'blur(0px)' });
      gsap.set(nextScene, { zIndex: 2, opacity: 0, scale: 1.06, filter: 'blur(8px)' });

      gsap.to(nextScene, {
        opacity: 1,
        scale: 1,
        filter: 'blur(0px)',
        duration,
        ease: 'power2.out',
        overwrite: 'auto',
        onComplete: () => {
          scenes.forEach((scene, i) => {
            gsap.set(scene, {
              zIndex: i === activeIndex ? 1 : 0,
              opacity: i === activeIndex ? 1 : 0,
              scale: 1,
              filter: 'blur(0px)',
            });
          });
        },
      });
    });
  }, [activeIndex]);

  return (
    <div ref={containerRef} className="fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {categories.map((category) => (
        <img
          key={category.id}
          src={category.background}
          alt={category.title}
          className="bg-scene absolute inset-0 h-full w-full object-cover object-center will-change-transform"
          draggable={false}
        />
      ))}
    </div>
  );
}
