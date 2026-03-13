/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs');
const path = require('path');

// SVG content for a clock/timer icon (blue theme matching the app)
const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" fill="#0f172a" rx="4"/>
  <circle cx="16" cy="16" r="11" fill="none" stroke="#0ea5e9" stroke-width="2.5"/>
  <circle cx="16" cy="16" r="2.5" fill="#0ea5e9"/>
  <line x1="16" y1="16" x2="16" y2="7" stroke="#0ea5e9" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="16" y1="16" x2="23" y2="16" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>
  <line x1="16" y1="4" x2="16" y2="5.5" stroke="#0ea5e9" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="16" y1="26.5" x2="16" y2="28" stroke="#0ea5e9" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="4" y1="16" x2="5.5" y2="16" stroke="#0ea5e9" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="26.5" y1="16" x2="28" y2="16" stroke="#0ea5e9" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

// SVG for light backgrounds (white bg with blue icon)
const svgLightContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" fill="#ffffff" rx="4"/>
  <circle cx="16" cy="16" r="11" fill="none" stroke="#0ea5e9" stroke-width="2.5"/>
  <circle cx="16" cy="16" r="2.5" fill="#0ea5e9"/>
  <line x1="16" y1="16" x2="16" y2="7" stroke="#0ea5e9" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="16" y1="16" x2="23" y2="16" stroke="#0284c7" stroke-width="2" stroke-linecap="round"/>
  <line x1="16" y1="4" x2="16" y2="5.5" stroke="#0ea5e9" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="16" y1="26.5" x2="16" y2="28" stroke="#0ea5e9" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="4" y1="16" x2="5.5" y2="16" stroke="#0ea5e9" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="26.5" y1="16" x2="28" y2="16" stroke="#0ea5e9" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

const svgPath = path.join(__dirname, '../public/logo.svg');
const svgLightPath = path.join(__dirname, '../public/logo-light.svg');

// Write SVGs
fs.writeFileSync(svgPath, svgContent);
fs.writeFileSync(svgLightPath, svgLightContent);
console.log('✓ Created logo.svg (dark theme)');
console.log('✓ Created logo-light.svg (light theme)');

console.log('\nFavicon files generated successfully!');
console.log('Update your layout.tsx to use these icons.');
