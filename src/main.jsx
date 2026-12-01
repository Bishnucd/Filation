import React from 'react';
import ReactDOM from 'react-dom/client';
import gsap from 'gsap';
import App from './App';
import './index.css';

// Sync GSAP ticker with monitor VSync / native refresh rate and force GPU compositing
gsap.ticker.lagSmoothing(0);
gsap.defaults({ force3D: true });

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
