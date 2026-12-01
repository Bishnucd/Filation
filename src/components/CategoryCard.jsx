import React from 'react';
import CategoryLogo from './CategoryLogo';

export default function CategoryCard({ category, isActive }) {
  return (
    <div
      className={`relative w-full flex flex-col items-center justify-center text-center text-white select-none transition-all duration-300 ${
        isActive ? 'p-7 md:p-8' : 'p-4 md:p-5'
      }`}
    >
      {/* Translucent Glass Box — present on ALL cards (center + side boxes) */}
      <div
        className={`absolute inset-0 backdrop-blur-md border transition-all duration-300 z-0 ${
          isActive
            ? 'rounded-[2.25rem] bg-black/35 border-white/20'
            : 'rounded-2xl bg-black/30 border-white/15 hover:bg-black/45'
        }`}
        style={{
          boxShadow: isActive
            ? '0 24px 55px -12px rgba(0,0,0,0.45), inset 0 1px 1px rgba(255,255,255,0.12)'
            : '0 10px 25px -8px rgba(0,0,0,0.35), inset 0 1px 1px rgba(255,255,255,0.08)',
        }}
      />

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center">
        <div className={`transform transition-transform duration-300 ${isActive ? 'mb-5 scale-100' : 'mb-0 scale-90'}`}>
          <CategoryLogo color={category.color} />
        </div>

        {isActive && (
          <div className="category-details">
            <h2 className="text-3xl md:text-5xl font-bold mb-3 tracking-tight drop-shadow-lg">
              {category.title}
            </h2>
            <p className="max-w-xs text-sm md:text-base opacity-85 leading-relaxed font-medium drop-shadow-md">
              {category.description}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
