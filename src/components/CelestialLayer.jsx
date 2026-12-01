import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Search, X } from 'lucide-react';
import { environmentStages } from '../data/environmentStages';

const buildOrbGradient = (stage) => {
  if (stage.orbState === 'moon') {
    // Sharper lunar disc edges
    return `radial-gradient(circle, ${stage.orbCore} 0%, ${stage.orbMid} 58%, ${stage.orbOuter} 66%, ${stage.orbEdge} 74%)`;
  }
  // Bright sun core fading through rich orange to transparent edge
  return `radial-gradient(circle, ${stage.orbCore} 0%, ${stage.orbCore} 26%, ${stage.orbMid} 48%, ${stage.orbOuter} 68%, ${stage.orbEdge} 82%)`;
};

export default function CelestialLayer({ activeIndex, isSearchOpen, setIsSearchOpen }) {
  const containerRef = useRef(null);
  const orbRef = useRef(null);
  const ctxRef = useRef(null);
  const prevIndexRef = useRef(activeIndex);
  const inputRef = useRef(null);
  const [searchValue, setSearchValue] = useState('');

  useEffect(() => {
    const initialStage = environmentStages[0];
    ctxRef.current = gsap.context(() => {
      gsap.set(orbRef.current, {
        xPercent: -50,
        yPercent: -50,
        left: initialStage.orbPos.left,
        top: initialStage.orbPos.top,
        background: buildOrbGradient(initialStage),
        boxShadow: `0 0 38px 6px ${initialStage.orbGlow}`,
        opacity: initialStage.orbOpacity,
      });
    }, containerRef);

    return () => ctxRef.current?.revert();
  }, []);

  useEffect(() => {
    const prevIndex = prevIndexRef.current;
    prevIndexRef.current = activeIndex;

    if (!ctxRef.current || !orbRef.current || prevIndex === activeIndex) return;

    const stage = environmentStages[activeIndex];
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const exitDur = reduced ? 0.1 : 0.3;
    const enterDur = reduced ? 0.15 : 0.45;
    const moveDur = reduced ? 0.18 : 0.65;

    const wrappedForward = prevIndex >= 6 && activeIndex <= 3;
    const wrappedBackward = prevIndex <= 3 && activeIndex >= 6;

    ctxRef.current.add(() => {
      // Exit right off-screen -> snap to left off-screen -> enter at left arc
      if (wrappedForward) {
        const tl = gsap.timeline();
        tl.to(orbRef.current, {
          left: '110%',
          top: '22%',
          opacity: 0,
          duration: exitDur,
          ease: 'power2.in',
          overwrite: 'auto',
        })
          .set(orbRef.current, {
            left: '-10%',
            top: '22%',
            background: buildOrbGradient(stage),
            boxShadow: `0 0 38px 6px ${stage.orbGlow}`,
          })
          .to(orbRef.current, {
            left: stage.orbPos.left,
            top: stage.orbPos.top,
            opacity: stage.orbOpacity,
            duration: enterDur,
            ease: 'power2.out',
          });
        return;
      }

      // Exit left off-screen -> snap to right off-screen -> enter at right arc
      if (wrappedBackward) {
        const tl = gsap.timeline();
        tl.to(orbRef.current, {
          left: '-10%',
          top: '22%',
          opacity: 0,
          duration: exitDur,
          ease: 'power2.in',
          overwrite: 'auto',
        })
          .set(orbRef.current, {
            left: '110%',
            top: '22%',
            background: buildOrbGradient(stage),
            boxShadow: `0 0 38px 6px ${stage.orbGlow}`,
          })
          .to(orbRef.current, {
            left: stage.orbPos.left,
            top: stage.orbPos.top,
            opacity: stage.orbOpacity,
            duration: enterDur,
            ease: 'power2.out',
          });
        return;
      }

      // Normal compass-arc sweep & Sun <-> Moon morph
      gsap.to(orbRef.current, {
        left: stage.orbPos.left,
        top: stage.orbPos.top,
        background: buildOrbGradient(stage),
        boxShadow: `0 0 38px 6px ${stage.orbGlow}`,
        opacity: stage.orbOpacity,
        duration: moveDur,
        ease: 'power2.inOut',
        overwrite: 'auto',
      });
    });
  }, [activeIndex]);

  useEffect(() => {
    if (isSearchOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isSearchOpen]);

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') setIsSearchOpen(false);
  };

  return (
    <div ref={containerRef} className="fixed inset-0 z-20 pointer-events-none">
      {/* Subtle atmospheric sky tint */}
      <div
        className="absolute inset-0 transition-colors duration-1000 z-0 pointer-events-none"
        style={{ backgroundColor: environmentStages[activeIndex].skyTint }}
      />

      {/* Single Morphing Sun/Moon Orb (Click to toggle search bar) */}
      <button
        type="button"
        ref={orbRef}
        onClick={() => setIsSearchOpen((prev) => !prev)}
        aria-label={isSearchOpen ? 'Close search bar' : 'Open search bar'}
        className="absolute w-20 h-20 rounded-full cursor-pointer pointer-events-auto flex items-center justify-center group transition-transform duration-300 hover:scale-110 focus:outline-none"
      >
        <Search className="text-black/25 group-hover:text-black/55 transition-colors w-4 h-4" />
      </button>

      {/* Faint Search Bar UI */}
      <div
        className={`absolute top-20 left-1/2 -translate-x-1/2 w-[90vw] max-w-md transition-all duration-500 transform ${
          isSearchOpen ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 -translate-y-4 pointer-events-none'
        }`}
      >
        <div className="relative bg-black/45 backdrop-blur-xl border border-white/15 rounded-full px-6 py-3 flex items-center shadow-2xl">
          <Search className="text-white/40 w-5 h-5 mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search category..."
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            onKeyDown={handleKeyDown}
            className="bg-transparent border-none outline-none text-white placeholder-white/30 w-full text-base md:text-lg"
          />
          <button
            type="button"
            onClick={() => setIsSearchOpen(false)}
            aria-label="Close search"
            className="ml-3 text-white/40 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
