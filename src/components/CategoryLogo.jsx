import React from 'react';
import categoryLogo from '../assets/logos/category-logo.webp';

export default function CategoryLogo({ color }) {
  return (
    <div
      className="w-24 h-24 mb-6"
      style={{
        backgroundColor: color,
        maskImage: `url(${categoryLogo})`,
        WebkitMaskImage: `url(${categoryLogo})`,
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center'
      }}
    />
  );
}
