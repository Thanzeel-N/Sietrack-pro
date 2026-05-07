/**
 * Generates a 1024x1024 app icon with:
 *  - Dark navy (#1a1f3d) background
 *  - Logo cropped, recoloured: white→transparent, black→white, blue→#adcaf0
 *  - Centred with good padding
 */
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const BG = { r: 26, g: 31, b: 61 };       // #1a1f3d
const SIZE = 1024;

async function makeIcon() {
  const srcPath = path.join(__dirname, 'assets', 'icon.jpg');

  // ── Load source and get raw RGBA pixels ─────────────────────────────────
  const raw = await sharp(srcPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = raw.info;
  const pixels = raw.data;

  // ── Find tight bounding box (ignore white bg rows/cols) ─────────────────
  const isWhite = (i) => pixels[i] > 230 && pixels[i+1] > 230 && pixels[i+2] > 230;
  let rMin=height, rMax=0, cMin=width, cMax=0;
  for (let y=0; y<height; y++) {
    for (let x=0; x<width; x++) {
      const i = (y*width+x)*channels;
      if (!isWhite(i)) {
        if (y<rMin) rMin=y; if (y>rMax) rMax=y;
        if (x<cMin) cMin=x; if (x>cMax) cMax=x;
      }
    }
  }
  const pad = 30;
  rMin = Math.max(0, rMin-pad); rMax = Math.min(height-1, rMax+pad);
  cMin = Math.max(0, cMin-pad); cMax = Math.min(width-1, cMax+pad);
  const cropW = cMax-cMin+1, cropH = rMax-rMin+1;
  const logoSize = cropW * cropH * 4; // RGBA

  // ── Recolour: white→transparent, black→white, blue→#adcaf0 ──────────────
  const recoloured = Buffer.alloc(logoSize);
  for (let y=0; y<cropH; y++) {
    for (let x=0; x<cropW; x++) {
      const si = ((rMin+y)*width+(cMin+x))*channels;
      const di = (y*cropW+x)*4;
      const r=pixels[si], g=pixels[si+1], b=pixels[si+2];
      if (r>220 && g>220 && b>220) {
        // white → transparent
        recoloured[di]=0; recoloured[di+1]=0; recoloured[di+2]=0; recoloured[di+3]=0;
      } else if (b>130 && r<130 && g<130) {
        // blue building → #adcaf0 (lighter blue pops on dark bg)
        recoloured[di]=173; recoloured[di+1]=202; recoloured[di+2]=240; recoloured[di+3]=255;
      } else {
        // text/dark → white
        recoloured[di]=255; recoloured[di+1]=255; recoloured[di+2]=255; recoloured[di+3]=255;
      }
    }
  }

  // ── Scale logo to 82% width of icon ─────────────────────────────────────
  const maxW = Math.round(SIZE * 0.82);
  const maxH = Math.round(SIZE * 0.60);
  const scale = Math.min(maxW/cropW, maxH/cropH);
  const logoW = Math.round(cropW*scale);
  const logoH = Math.round(cropH*scale);

  const logoScaled = await sharp(recoloured, { raw:{ width:cropW, height:cropH, channels:4 } })
    .resize(logoW, logoH, { fit:'fill', kernel:'lanczos3' })
    .png()
    .toBuffer();

  // ── Compose on dark background ───────────────────────────────────────────
  const bgCanvas = await sharp({
    create: { width:SIZE, height:SIZE, channels:3, background:BG }
  }).png().toBuffer();

  const left = Math.round((SIZE-logoW)/2);
  const top  = Math.round((SIZE-logoH)/2) - 20;

  const iconBuf = await sharp(bgCanvas)
    .composite([{ input: logoScaled, left, top, blend:'over' }])
    .png()
    .toBuffer();

  fs.writeFileSync(path.join(__dirname,'assets','icon.png'), iconBuf);
  console.log(`✓ assets/icon.png  ${SIZE}×${SIZE}`);

  // ── Adaptive icon (tighter logo, more safe-zone padding 70%) ─────────────
  const maxW2 = Math.round(SIZE*0.68);
  const maxH2 = Math.round(SIZE*0.50);
  const scale2 = Math.min(maxW2/cropW, maxH2/cropH);
  const logoW2 = Math.round(cropW*scale2);
  const logoH2 = Math.round(cropH*scale2);

  const logoScaled2 = await sharp(recoloured, { raw:{ width:cropW, height:cropH, channels:4 } })
    .resize(logoW2, logoH2, { fit:'fill', kernel:'lanczos3' })
    .png()
    .toBuffer();

  const bgCanvas2 = await sharp({
    create: { width:SIZE, height:SIZE, channels:3, background:BG }
  }).png().toBuffer();

  const left2 = Math.round((SIZE-logoW2)/2);
  const top2  = Math.round((SIZE-logoH2)/2) - 10;

  const adaptBuf = await sharp(bgCanvas2)
    .composite([{ input: logoScaled2, left:left2, top:top2, blend:'over' }])
    .png()
    .toBuffer();

  fs.writeFileSync(path.join(__dirname,'assets','adaptive-icon.png'), adaptBuf);
  console.log(`✓ assets/adaptive-icon.png  ${SIZE}×${SIZE}`);

  // ── Preview at 400×400 ────────────────────────────────────────────────────
  const previewBuf = await sharp(iconBuf).resize(400,400).png().toBuffer();
  fs.writeFileSync(path.join(__dirname,'assets','icon_preview.png'), previewBuf);
  console.log('✓ assets/icon_preview.png (400×400 preview)');
}

makeIcon().catch(e => { console.error(e); process.exit(1); });
