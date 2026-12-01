import { useState, useEffect, useRef, useCallback } from 'react';

export function useCarousel(count, { autoPlayMs = 3000, isPaused = false, isDisabled = false } = {}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const autoTimer = useRef(null);
  const wheelAccum = useRef(0);
  const wheelResetTimer = useRef(null);

  const dragStart = useRef(null);
  const isDragging = useRef(false);

  const resetAutoTimer = useCallback(() => {
    if (autoTimer.current) {
      clearInterval(autoTimer.current);
      autoTimer.current = null;
    }
    if (isPaused || isDisabled || autoPlayMs <= 0) return;

    autoTimer.current = setInterval(() => {
      if (document.activeElement?.tagName === 'INPUT') return;
      setActiveIndex((prev) => (prev + 1) % count);
    }, autoPlayMs);
  }, [autoPlayMs, count, isPaused, isDisabled]);

  const navigate = useCallback((steps) => {
    if (isDisabled || steps === 0) return;
    if (document.activeElement?.tagName === 'INPUT') return;

    setActiveIndex((prev) => ((prev + steps) % count + count) % count);
    resetAutoTimer();
  }, [count, isDisabled, resetAutoTimer]);

  // 3-second automatic progression
  useEffect(() => {
    resetAutoTimer();
    return () => {
      if (autoTimer.current) clearInterval(autoTimer.current);
    };
  }, [resetAutoTimer]);

  useEffect(() => {
    if (isDisabled) return;

    const handleWheel = (e) => {
      e.preventDefault();
      const rawDelta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(rawDelta) < 2) return;

      wheelAccum.current += rawDelta;
      if (wheelResetTimer.current) clearTimeout(wheelResetTimer.current);
      wheelResetTimer.current = setTimeout(() => {
        wheelAccum.current = 0;
      }, 160);

      const threshold = 40;
      if (Math.abs(wheelAccum.current) >= threshold) {
        const steps = Math.trunc(wheelAccum.current / threshold);
        wheelAccum.current -= steps * threshold;
        navigate(steps > 0 ? 1 : -1);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') navigate(1);
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') navigate(-1);
    };

    const handleMouseDown = (e) => {
      if (e.button !== 0 || e.target.closest('button, input, .category-slot')) return;
      dragStart.current = { x: e.clientX, y: e.clientY };
      isDragging.current = true;
    };

    const handleMouseMove = (e) => {
      if (!isDragging.current || !dragStart.current) return;
      const deltaX = dragStart.current.x - e.clientX;
      const deltaY = dragStart.current.y - e.clientY;
      const stepPx = 75;

      if (Math.abs(deltaX) >= stepPx || Math.abs(deltaY) >= stepPx) {
        const primary = Math.abs(deltaX) >= Math.abs(deltaY) ? deltaX : deltaY;
        navigate(primary > 0 ? 1 : -1);
        dragStart.current = { x: e.clientX, y: e.clientY };
      }
    };

    const handleMouseUp = () => {
      isDragging.current = false;
      dragStart.current = null;
    };

    const handleTouchStart = (e) => {
      if (e.target.closest('button, input')) return;
      dragStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    const handleTouchMove = (e) => {
      if (!dragStart.current) return;
      const deltaX = dragStart.current.x - e.touches[0].clientX;
      const deltaY = dragStart.current.y - e.touches[0].clientY;
      const stepPx = 60;

      if (Math.abs(deltaX) >= stepPx || Math.abs(deltaY) >= stepPx) {
        const primary = Math.abs(deltaX) >= Math.abs(deltaY) ? deltaX : deltaY;
        navigate(primary > 0 ? 1 : -1);
        dragStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    };

    const handleTouchEnd = () => {
      dragStart.current = null;
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd);

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [isDisabled, navigate]);

  useEffect(() => {
    return () => {
      if (wheelResetTimer.current) clearTimeout(wheelResetTimer.current);
      if (autoTimer.current) clearInterval(autoTimer.current);
    };
  }, []);

  return { activeIndex, navigate };
}
