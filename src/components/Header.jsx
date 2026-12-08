import React from 'react';
import mainLogo from '../assets/logos/main-logo.webp';

export default function Header() {
  return (
    <header className="fixed top-0 left-0 w-full z-50 p-8 flex justify-between items-center pointer-events-none">
      <div className="pointer-events-auto">
        <img src={mainLogo} alt="Filation" className="h-8 w-auto object-contain" />
      </div>
      <div className="hidden md:block text-white/40 text-xs tracking-[0.2em] font-medium uppercase">
        Creative File Management
      </div>
    </header>
  );
}
