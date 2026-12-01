import { useState, useEffect, useRef, useCallback } from 'react';

export function useCarousel(count) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lastMove, setLastMove] = useState({ axis: 'x', direction: 1 });
  const isLocked = useRef(false);
  const lockTimer = useRef(null);

  const dragStart = useRef(null);
  const isDragging = useRef(false);

  const navigate = useCallback((direction, axis = 'x') => {
    if (isLocked.current) return;

    // Check if an input is focused
    if (document.activeElement.tagName === 'INPUT') return;

    isLocked.current = true;
    setLastMove({ axis, direction });
    setActiveIndex((prev) => (prev + direction + count) % count);

    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 200 : 800;
    if (lockTimer.current) clearTimeout(lockTimer.current);
    lockTimer.current = setTimeout(() => {
      isLocked.current = false;
    }, duration);
  }, [count]);

  useEffect(() => {
    const handleWheel = (e) => {
      e.preventDefault();
      if (Math.abs(e.deltaY) > 10 || Math.abs(e.deltaX) > 10) {
        const dir = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        navigate(dir > 0 ? 1 : -1, 'x');
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'ArrowRight') navigate(1, 'x');
      if (e.key === 'ArrowLeft') navigate(-1, 'x');
      if (e.key === 'ArrowDown') navigate(1, 'y');
      if (e.key === 'ArrowUp') navigate(-1, 'y');
    };

    const handleMouseDown = (e) => {
      dragStart.current = { x: e.clientX, y: e.clientY };
      isDragging.current = true;
    };

    const handleMouseUp = (e) => {
      if (!isDragging.current || !dragStart.current) return;
      const deltaX = dragStart.current.x - e.clientX;
      const deltaY = dragStart.current.y - e.clientY;

      if (Math.abs(deltaX) > 50 || Math.abs(deltaY) > 50) {
        if (Math.abs(deltaX) >= Math.abs(deltaY)) {
          navigate(deltaX > 0 ? 1 : -1, 'x');
        } else {
          navigate(deltaY > 0 ? 1 : -1, 'y');
        }
      }
      isDragging.current = false;
      dragStart.current = null;
    };

    const handleTouchStart = (e) => {
      dragStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    const handleTouchEnd = (e) => {
      if (!dragStart.current) return;
      const deltaX = dragStart.current.x - e.changedTouches[0].clientX;
      const deltaY = dragStart.current.y - e.changedTouches[0].clientY;

      if (Math.abs(deltaX) > 40 || Math.abs(deltaY) > 40) {
        if (Math.abs(deltaX) >= Math.abs(deltaY)) {
          navigate(deltaX > 0 ? 1 : -1, 'x');
        } else {
          navigate(deltaY > 0 ? 1 : -1, 'y');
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
    };
  }, []);

  return { activeIndex, lastMove, navigate };
}
