import { useState, useEffect, useRef, useCallback } from 'react';

export function useCarousel(count, { autoPlayMs = 3000, isPaused = false } = {}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lastMove, setLastMove] = useState({ axis: 'x', direction: 1 });
  const isLocked = useRef(false);
  const lockTimer = useRef(null);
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
    if (isPaused || autoPlayMs <= 0) return;

    autoTimer.current = setInterval(() => {
      if (isLocked.current || document.activeElement?.tagName === 'INPUT') return;
      setLastMove({ axis: 'x', direction: 1 });
      setActiveIndex((prev) => (prev + 1) % count);
    }, autoPlayMs);
  }, [autoPlayMs, count, isPaused]);

  const navigate = useCallback((steps, axis = 'x') => {
    if (isLocked.current || steps === 0) return;
    if (document.activeElement?.tagName === 'INPUT') return;

    const direction = steps > 0 ? 1 : -1;
    const clampedSteps = Math.max(-3, Math.min(3, steps));

    isLocked.current = true;
    setLastMove({ axis, direction });
    setActiveIndex((prev) => ((prev + clampedSteps) % count + count) % count);
    resetAutoTimer();

    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 150 : 380;
    if (lockTimer.current) clearTimeout(lockTimer.current);
    lockTimer.current = setTimeout(() => {
      isLocked.current = false;
    }, duration);
  }, [count, resetAutoTimer]);

  // 3-second automatic progression
  useEffect(() => {
    resetAutoTimer();
    return () => {
      if (autoTimer.current) clearInterval(autoTimer.current);
    };
  }, [resetAutoTimer]);

  useEffect(() => {
    const computeDragSteps = (delta, elapsedMs) => {
      const absDelta = Math.abs(delta);
      const velocity = absDelta / Math.max(elapsedMs, 16); // px per ms
      const sign = delta > 0 ? 1 : -1;
      if (absDelta > 260 || velocity > 1.6) return sign * 3;
      if (absDelta > 130 || velocity > 0.85) return sign * 2;
      return sign;
    };

    const handleWheel = (e) => {
      e.preventDefault();
      const rawDelta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(rawDelta) < 4) return;

      wheelAccum.current += rawDelta;
      if (wheelResetTimer.current) clearTimeout(wheelResetTimer.current);
      wheelResetTimer.current = setTimeout(() => {
        wheelAccum.current = 0;
      }, 140);

      const absAccum = Math.abs(wheelAccum.current);
      if (absAccum >= 24) {
        const sign = wheelAccum.current > 0 ? 1 : -1;
        const steps = absAccum >= 280 ? 3 : absAccum >= 130 ? 2 : 1;
        wheelAccum.current = 0;
        navigate(sign * steps, 'x');
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'ArrowRight') navigate(1, 'x');
      if (e.key === 'ArrowLeft') navigate(-1, 'x');
      if (e.key === 'ArrowDown') navigate(1, 'y');
      if (e.key === 'ArrowUp') navigate(-1, 'y');
    };

    const handleMouseDown = (e) => {
      if (e.button !== 0 || e.target.closest('button, input')) return;
      dragStart.current = { x: e.clientX, y: e.clientY, time: performance.now() };
      isDragging.current = true;
    };

    const handleMouseUp = (e) => {
      if (!isDragging.current || !dragStart.current) return;
      const deltaX = dragStart.current.x - e.clientX;
      const deltaY = dragStart.current.y - e.clientY;
      const elapsed = performance.now() - dragStart.current.time;

      if (Math.abs(deltaX) > 35 || Math.abs(deltaY) > 35) {
        if (Math.abs(deltaX) >= Math.abs(deltaY)) {
          navigate(computeDragSteps(deltaX, elapsed), 'x');
        } else {
          navigate(computeDragSteps(deltaY, elapsed), 'y');
        }
      }
      isDragging.current = false;
      dragStart.current = null;
    };

    const handleTouchStart = (e) => {
      if (e.target.closest('button, input')) return;
      dragStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: performance.now() };
    };

    const handleTouchEnd = (e) => {
      if (!dragStart.current) return;
      const deltaX = dragStart.current.x - e.changedTouches[0].clientX;
      const deltaY = dragStart.current.y - e.changedTouches[0].clientY;
      const elapsed = performance.now() - dragStart.current.time;

      if (Math.abs(deltaX) > 30 || Math.abs(deltaY) > 30) {
        if (Math.abs(deltaX) >= Math.abs(deltaY)) {
          navigate(computeDragSteps(deltaX, elapsed), 'x');
        } else {
          navigate(computeDragSteps(deltaY, elapsed), 'y');
        }
      }
      dragStart.current = null;
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchend', handleTouchEnd);

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [navigate]);

  useEffect(() => {
    return () => {
      if (lockTimer.current) clearTimeout(lockTimer.current);
      if (wheelResetTimer.current) clearTimeout(wheelResetTimer.current);
      if (autoTimer.current) clearInterval(autoTimer.current);
    };
  }, []);

  return { activeIndex, lastMove, navigate };
}
