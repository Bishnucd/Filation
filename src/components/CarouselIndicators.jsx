import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function CarouselIndicators({ count, activeIndex, color, navigate, goToIndex }) {
  return (
    <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-50 flex items-center gap-8">
      <button
        onClick={() => navigate(-1)}
        className="text-white/20 hover:text-white transition-colors"
        aria-label="Previous category"
      >
        <ChevronLeft size={24} />
      </button>

      <div className="flex gap-3">
        {Array.from({ length: count }).map((_, i) => (
          <button
            key={i}
            onClick={() => goToIndex(i)}
            className="w-2 h-2 rounded-full transition-all duration-500"
            style={{
              backgroundColor: i === activeIndex ? color : 'rgba(255, 255, 255, 0.2)',
              transform: i === activeIndex ? 'scale(1.5)' : 'scale(1)'
            }}
            aria-label={`Go to category ${i + 1}`}
          />
        ))}
      </div>

      <button
        onClick={() => navigate(1)}
        className="text-white/20 hover:text-white transition-colors"
        aria-label="Next category"
      >
        <ChevronRight size={24} />
      </button>
    </div>
  );
}
