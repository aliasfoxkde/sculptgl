/**
 * Icon generation script for SculptGL PWA
 * This script creates the necessary icon files for PWA installation
 */

const fs = require('fs');
const path = require('path');

// Icon sizes needed for PWA
const ICON_SIZES = [72, 96, 128, 144, 152, 192, 384, 512];

// Create icons directory if it doesn't exist
const iconsDir = path.join(__dirname, '../app/icons');
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

// Create screenshots directory
const screenshotsDir = path.join(__dirname, '../app/screenshots');
if (!fs.existsSync(screenshotsDir)) {
  fs.mkdirSync(screenshotsDir, { recursive: true });
}

// SVG icon template for SculptGL
const svgIcon = `
<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#4a90e2;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#2c5aa0;stop-opacity:1" />
    </linearGradient>
  </defs>
  
  <!-- Background circle -->
  <circle cx="256" cy="256" r="240" fill="url(#grad1)" stroke="#1a365d" stroke-width="8"/>
  
  <!-- Sculpting tool representation -->
  <g transform="translate(256,256)">
    <!-- Tool handle -->
    <rect x="-8" y="60" width="16" height="120" fill="#8b4513" rx="8"/>
    
    <!-- Tool tip -->
    <ellipse cx="0" cy="40" rx="25" ry="15" fill="#c0c0c0"/>
    <ellipse cx="0" cy="35" rx="20" ry="12" fill="#e0e0e0"/>
    
    <!-- Sculpted sphere -->
    <circle cx="0" cy="-40" r="50" fill="#d4af37" opacity="0.9"/>
    <circle cx="-15" cy="-55" r="35" fill="#f4d03f" opacity="0.7"/>
    <circle cx="20" cy="-25" r="25" fill="#f7dc6f" opacity="0.6"/>
    
    <!-- Highlight -->
    <ellipse cx="-10" cy="-60" rx="15" ry="10" fill="#ffffff" opacity="0.4"/>
  </g>
  
  <!-- App name -->
  <text x="256" y="450" text-anchor="middle" font-family="Arial, sans-serif" font-size="36" font-weight="bold" fill="white">SculptGL</text>
</svg>
`.trim();

// Write the SVG icon
fs.writeFileSync(path.join(iconsDir, 'icon.svg'), svgIcon);

// Create a simple HTML file to generate PNG icons from SVG
const iconGeneratorHtml = `
<!DOCTYPE html>
<html>
<head>
    <title>Icon Generator</title>
    <style>
        canvas { border: 1px solid #ccc; margin: 10px; }
        .container { display: flex; flex-wrap: wrap; }
    </style>
</head>
<body>
    <h1>SculptGL Icon Generator</h1>
    <p>This page generates PNG icons from the SVG. Right-click each canvas and save as PNG.</p>
    <div class="container" id="container"></div>
    
    <script>
        const svgData = \`${svgIcon}\`;
        const sizes = ${JSON.stringify(ICON_SIZES)};
        
        function generateIcon(size) {
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            canvas.title = \`icon-\${size}x\${size}.png\`;
            
            const ctx = canvas.getContext('2d');
            const img = new Image();
            
            img.onload = function() {
                ctx.drawImage(img, 0, 0, size, size);
            };
            
            const blob = new Blob([svgData], { type: 'image/svg+xml' });
            const url = URL.createObjectURL(blob);
            img.src = url;
            
            const label = document.createElement('div');
            label.textContent = \`\${size}x\${size}\`;
            label.style.textAlign = 'center';
            
            const wrapper = document.createElement('div');
            wrapper.appendChild(canvas);
            wrapper.appendChild(label);
            
            return wrapper;
        }
        
        sizes.forEach(size => {
            document.getElementById('container').appendChild(generateIcon(size));
        });
    </script>
</body>
</html>
`;

fs.writeFileSync(path.join(iconsDir, 'generator.html'), iconGeneratorHtml);

// Create README for icon generation
const iconReadme = `
# PWA Icons for SculptGL

## Generating Icons

1. Open \`generator.html\` in a web browser
2. Right-click each canvas and save as PNG with the filename shown below the canvas
3. Save all icons to the \`app/icons/\` directory

## Required Icon Files

${ICON_SIZES.map(size => `- icon-${size}x${size}.png`).join('\n')}

## Additional Assets Needed

- shortcut-new.png (96x96) - Icon for "New Sculpture" shortcut
- shortcut-load.png (96x96) - Icon for "Load Model" shortcut

## Screenshots

Create these screenshots for the app store:
- desktop-1.png (1280x720) - Desktop interface screenshot
- mobile-1.png (390x844) - Mobile interface screenshot

Place screenshots in \`app/screenshots/\` directory.

## Alternative: Using ImageMagick

If you have ImageMagick installed, you can generate icons from the SVG:

\`\`\`bash
${ICON_SIZES.map(size => 
  `convert app/icons/icon.svg -resize ${size}x${size} app/icons/icon-${size}x${size}.png`
).join('\n')}
\`\`\`
`;

fs.writeFileSync(path.join(iconsDir, 'README.md'), iconReadme);

console.log('Icon generation files created successfully!');
console.log('Next steps:');
console.log('1. Open app/icons/generator.html in a browser');
console.log('2. Save each canvas as PNG with the specified filename');
console.log('3. Create shortcut icons and screenshots as described in app/icons/README.md');
