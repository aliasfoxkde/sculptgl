
# PWA Icons for SculptGL

## Generating Icons

1. Open `generator.html` in a web browser
2. Right-click each canvas and save as PNG with the filename shown below the canvas
3. Save all icons to the `app/icons/` directory

## Required Icon Files

- icon-72x72.png
- icon-96x96.png
- icon-128x128.png
- icon-144x144.png
- icon-152x152.png
- icon-192x192.png
- icon-384x384.png
- icon-512x512.png

## Additional Assets Needed

- shortcut-new.png (96x96) - Icon for "New Sculpture" shortcut
- shortcut-load.png (96x96) - Icon for "Load Model" shortcut

## Screenshots

Create these screenshots for the app store:
- desktop-1.png (1280x720) - Desktop interface screenshot
- mobile-1.png (390x844) - Mobile interface screenshot

Place screenshots in `app/screenshots/` directory.

## Alternative: Using ImageMagick

If you have ImageMagick installed, you can generate icons from the SVG:

```bash
convert app/icons/icon.svg -resize 72x72 app/icons/icon-72x72.png
convert app/icons/icon.svg -resize 96x96 app/icons/icon-96x96.png
convert app/icons/icon.svg -resize 128x128 app/icons/icon-128x128.png
convert app/icons/icon.svg -resize 144x144 app/icons/icon-144x144.png
convert app/icons/icon.svg -resize 152x152 app/icons/icon-152x152.png
convert app/icons/icon.svg -resize 192x192 app/icons/icon-192x192.png
convert app/icons/icon.svg -resize 384x384 app/icons/icon-384x384.png
convert app/icons/icon.svg -resize 512x512 app/icons/icon-512x512.png
```
