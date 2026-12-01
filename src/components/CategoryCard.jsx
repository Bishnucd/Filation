import React from 'react';
import CategoryLogo from './CategoryLogo';

export default function CategoryCard({ category }) {
  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center p-8 text-center text-white select-none">
      {/* Tinted Glass Surface */}
      <div
        className="absolute inset-0 rounded-[2.5rem] bg-black/20 backdrop-blur-md border border-white/10 shadow-2xl z-0"
        style={{
          boxShadow: `0 20px 50px -10px rgba(0,0,0,0.3), inset 0 1px 1px rgba(255,255,255,0.1)`
        }}
      />

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center">
        <div className="mb-6 transform transition-transform duration-500 group-hover:scale-110">
          <CategoryLogo color={category.color} />
        </div>

        <h2 className="text-4xl md:text-5xl font-bold mb-4 tracking-tight drop-shadow-lg">
          {category.title}
        </h2>

        <p className="max-w-xs text-base md:text-lg opacity-80 leading-relaxed font-medium drop-shadow-md">
          {category.description}
        </p>
      </div>
    </div>
  );
}
