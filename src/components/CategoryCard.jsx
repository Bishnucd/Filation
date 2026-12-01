import React from 'react';
import CategoryLogo from './CategoryLogo';

export default function CategoryCard({ category, isActive }) {
  return (
    <div className="relative w-full flex flex-col items-center justify-center p-6 md:p-8 text-center text-white select-none">
      {/* Tinted Glass Surface — visible only on the active center card */}
      <div
        className={`absolute inset-0 rounded-[2.5rem] bg-black/25 backdrop-blur-md border border-white/10 transition-opacity duration-500 z-0 ${
          isActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        style={{
          boxShadow: '0 20px 50px -10px rgba(0,0,0,0.35), inset 0 1px 1px rgba(255,255,255,0.1)',
        }}
      />

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center">
        <div className={`transform transition-transform duration-500 ${isActive ? 'mb-5 scale-100' : 'mb-0 scale-90'}`}>
          <CategoryLogo color={category.color} />
        </div>

        <div
          className={`category-details transition-all duration-400 ${
            isActive ? 'opacity-100 max-h-48' : 'opacity-0 max-h-0 overflow-hidden pointer-events-none'
          }`}
        >
          <h2 className="text-3xl md:text-5xl font-bold mb-3 tracking-tight drop-shadow-lg">
            {category.title}
          </h2>
          <p className="max-w-xs text-sm md:text-base opacity-85 leading-relaxed font-medium drop-shadow-md">
            {category.description}
          </p>
        </div>
      </div>
    </div>
  );
}
