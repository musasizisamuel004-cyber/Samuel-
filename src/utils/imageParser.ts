/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SliderSettings } from '../types';

/**
 * Loads an image from a URL or source file securely and returns a promise resolving to an HTMLImageElement.
 * Uses crossOrigin = 'anonymous' to prevent canvas taint issues.
 */
export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(new Error('Failed to load image.'));
    img.src = src;
  });
}

/**
 * Generates an repeating paper grain texture of specified intensity on an offscreen canvas
 */
let cachedPaperPattern: CanvasPattern | null = null;
let cachedNoiseIntensity = -1;

function getPaperPattern(ctx: CanvasRenderingContext2D, opacity: number): CanvasPattern {
  // If pattern is cached and matches current relative texture, return it
  if (cachedPaperPattern && cachedNoiseIntensity === opacity) {
    return cachedPaperPattern;
  }

  const paperCanvas = document.createElement('canvas');
  paperCanvas.width = 256;
  paperCanvas.height = 256;
  const pCtx = paperCanvas.getContext('2d')!;
  const pImgData = pCtx.createImageData(256, 256);
  const d = pImgData.data;

  // Render randomized high-contrast paper fibers and noise
  for (let i = 0; i < d.length; i += 4) {
    // Background noise
    const val = 128 + (Math.random() - 0.5) * 50;
    
    // Grid alignment fibers (fabric grain simulation)
    const x = (i / 4) % 256;
    const y = Math.floor((i / 4) / 256);
    const fabric = (Math.sin(x / 1.5) + Math.cos(y / 1.5)) * 8;
    
    // Canvas cloth fibers
    const verticalFiber = Math.sin(x / 0.5) > 0.92 ? 15 : 0;
    const horizFiber = Math.sin(y / 0.5) > 0.92 ? 15 : 0;
    
    const finalVal = Math.max(0, Math.min(255, val + fabric + verticalFiber + horizFiber));

    d[i] = finalVal;     // R
    d[i + 1] = finalVal; // G
    d[i + 2] = finalVal; // B
    d[i + 3] = 255;      // A
  }

  pCtx.putImageData(pImgData, 0, 0);
  cachedPaperPattern = ctx.createPattern(paperCanvas, 'repeat')!;
  cachedNoiseIntensity = opacity;
  return cachedPaperPattern;
}

/**
 * Helper to process the main image transforms on the canvas.
 * Applies the classic "Color Dodge Sketch Filter" hardware-accelerated via Canvas filters.
 */
export function renderSketch(
  image: HTMLImageElement,
  settings: SliderSettings,
  colored: boolean,
  inverted: boolean,
  tintColor: string,
  targetCanvas: HTMLCanvasElement,
  maxDimension: number | null,
  rotation: number = 0, // 0, 90, 180, 270
  flipH: boolean = false,
  flipV: boolean = false
): void {
  let originalW = image.naturalWidth || image.width;
  let originalH = image.naturalHeight || image.height;

  // Handle bounding box size calculations depending on 90/270 rotation degrees
  const is90or270 = rotation === 90 || rotation === 180 || rotation === 270;
  const is90or270Swap = rotation === 90 || rotation === 270;

  let rotatedW = is90or270Swap ? originalH : originalW;
  let rotatedH = is90or270Swap ? originalW : originalH;

  let targetW = rotatedW;
  let targetH = rotatedH;

  if (maxDimension) {
    const ratio = Math.min(maxDimension / rotatedW, maxDimension / rotatedH, 1);
    targetW = Math.round(rotatedW * ratio);
    targetH = Math.round(rotatedH * ratio);
  }

  targetCanvas.width = targetW;
  targetCanvas.height = targetH;

  const ctx = targetCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, targetW, targetH);

  // 1. Create offscreen workspace canvases
  const canvasA = document.createElement('canvas');
  canvasA.width = targetW;
  canvasA.height = targetH;
  const ctxA = canvasA.getContext('2d')!;

  const canvasB = document.createElement('canvas');
  canvasB.width = targetW;
  canvasB.height = targetH;
  const ctxB = canvasB.getContext('2d')!;

  // 2. Draw base image onto Canvas A (Grayscale or Color adjusted)
  ctxA.save();
  ctxA.translate(targetW / 2, targetH / 2);
  let scaleX = flipH ? -1 : 1;
  let scaleY = flipV ? -1 : 1;
  ctxA.scale(scaleX, scaleY);
  if (rotation !== 0) {
    ctxA.rotate((rotation * Math.PI) / 180);
  }

  // Draw centered based on rotated coordinates
  const drawW = is90or270Swap ? targetH : targetW;
  const drawH = is90or270Swap ? targetW : targetH;

  const satValue = colored ? settings.saturation : 0;
  ctxA.filter = `brightness(${settings.brightness}%) contrast(${settings.contrast}%) saturate(${satValue}%)`;
  ctxA.drawImage(image, -drawW / 2, -drawH / 2, drawW, drawH);
  ctxA.restore();

  // 3. Draw inverted, blurred image onto Canvas B for edge extraction
  ctxB.save();
  ctxB.translate(targetW / 2, targetH / 2);
  ctxB.scale(scaleX, scaleY);
  if (rotation !== 0) {
    ctxB.rotate((rotation * Math.PI) / 180);
  }

  // Standard Edge extraction needs inverted grayscale tones blurred
  const safeBlur = Math.max(1, settings.blurRadius);
  ctxB.filter = `grayscale(100%) invert(100%) blur(${safeBlur}px)`;
  ctxB.drawImage(image, -drawW / 2, -drawH / 2, drawW, drawH);
  ctxB.restore();

  // 4. Assemble standard Color Dodge Sketch on target canvas
  // First, paste base image A
  ctx.drawImage(canvasA, 0, 0, targetW, targetH);

  // Second, apply inverted blurred B using Color-Dodge
  ctx.globalCompositeOperation = 'color-dodge';
  ctx.globalAlpha = settings.lineStrength / 100;
  ctx.drawImage(canvasB, 0, 0, targetW, targetH);
  ctx.globalAlpha = 1.0;
  ctx.globalCompositeOperation = 'source-over';

  // 5. Deep shading Multiply overlay (for pencil weights / dark curves)
  // Grayscale line-drawings look incredibly rich when soft photographic midtones are layered back in at low opacity
  if (settings.darkThreshold > 0) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = settings.darkThreshold / 220; // safe max density
    ctx.drawImage(canvasA, 0, 0, targetW, targetH);
    ctx.globalAlpha = 1.0;
    ctx.globalCompositeOperation = 'source-over';
  }

  // 6. Optional Ink Level sharpening (Technical inking / Blueprint vector lines)
  // This uses a threshold shader to turn lighter gray noise into solid, beautiful white or black lines
  if (settings.inkLevels > 0) {
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = targetW;
    tempCanvas.height = targetH;
    const tempCtx = tempCanvas.getContext('2d')!;
    tempCtx.drawImage(targetCanvas, 0, 0);

    const imgData = tempCtx.getImageData(0, 0, targetW, targetH);
    const d = imgData.data;
    const threshold = (255 - (settings.inkLevels * 2.2)); // map 1..100 -> threshold

    for (let i = 0; i < d.length; i += 4) {
      const gray = (d[i] + d[i+1] + d[i+2]) / 3;
      // High threshold clamping
      const finalVal = gray > threshold ? 255 : Math.max(0, gray - 50);
      d[i] = finalVal;
      d[i+1] = finalVal;
      d[i+2] = finalVal;
    }
    tempCtx.putImageData(imgData, 0, 0);
    ctx.drawImage(tempCanvas, 0, 0);
  }

  // 7. Optional procedural Crosshatching Patterns (woodcut, graphic engravement vibe)
  if (settings.crosshatch > 0) {
    const hatchCell = document.createElement('canvas');
    hatchCell.width = 12;
    hatchCell.height = 12;
    const hcCtx = hatchCell.getContext('2d')!;
    
    // Slate-grey charcoal strokes
    hcCtx.strokeStyle = 'rgba(30, 30, 30, 0.25)';
    hcCtx.lineWidth = 0.85;
    hcCtx.beginPath();
    
    // Diagonal stroke 1
    hcCtx.moveTo(0, 12);
    hcCtx.lineTo(12, 0);
    
    if (settings.crosshatch > 35) {
      // Counter diagonal stroke for denser crosshatching shading
      hcCtx.moveTo(0, 0);
      hcCtx.lineTo(12, 12);
    }
    hcCtx.stroke();

    const hatchPattern = ctx.createPattern(hatchCell, 'repeat')!;
    
    // Set multiply blending to place hatching lines over the sketch shadows
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = settings.crosshatch / 100;
    ctx.fillStyle = hatchPattern;
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.globalAlpha = 1.0;
    ctx.globalCompositeOperation = 'source-over';
  }

  // 8. Elegant Vignette Effect
  if (settings.vignette > 0) {
    const gradient = ctx.createRadialGradient(
      targetW / 2, targetH / 2, Math.max(targetW, targetH) * 0.35,
      targetW / 2, targetH / 2, Math.max(targetW, targetH) * 0.72
    );
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
    gradient.addColorStop(1, `rgba(0, 0, 0, ${settings.vignette / 110})`);

    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.globalAlpha = 1.0;
    ctx.globalCompositeOperation = 'source-over';
  }

  // 9. Hand-drawn Paper Canvas Texture Grain
  if (settings.paperTexture > 0) {
    // Canvas overlay blend
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = settings.paperTexture / 100;
    ctx.fillStyle = getPaperPattern(ctx, settings.paperTexture);
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.globalAlpha = 1.0;
    ctx.globalCompositeOperation = 'source-over';
  }

  // 10. Artistic Slate or Sepia Tints
  if (tintColor && tintColor !== 'none') {
    if (inverted) {
      // Chalk on colored background (blueprint): screen mode tints everything that is black, whites stay white!
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = tintColor;
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.globalCompositeOperation = 'source-over';
    } else {
      // Copper ink on aged canvas (sepia): multiply tints background white to brown, blacks to deep charcoal brown!
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = tintColor;
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.globalCompositeOperation = 'source-over';
    }
  } else if (inverted) {
    // If pure inverted without tint, draw whites outline on solid black
    const canvasInvert = document.createElement('canvas');
    canvasInvert.width = targetW;
    canvasInvert.height = targetH;
    const invCtx = canvasInvert.getContext('2d')!;
    invCtx.filter = 'invert(100%)';
    invCtx.drawImage(targetCanvas, 0, 0);
    ctx.drawImage(canvasInvert, 0, 0);
  }
}

/**
 * Renders the original image aligned with the sketch canvas coordinates, rotation, and flips.
 * This guarantees perfect side-by-side split comparison overlays.
 */
export function renderOriginalAligned(
  image: HTMLImageElement,
  targetCanvas: HTMLCanvasElement,
  maxDimension: number | null,
  rotation: number = 0,
  flipH: boolean = false,
  flipV: boolean = false
): void {
  let originalW = image.naturalWidth || image.width;
  let originalH = image.naturalHeight || image.height;

  const is90or270Swap = rotation === 90 || rotation === 270;

  let targetW = is90or270Swap ? originalH : originalW;
  let targetH = is90or270Swap ? originalW : originalH;

  if (maxDimension) {
    const ratio = Math.min(maxDimension / targetW, maxDimension / targetH, 1);
    targetW = Math.round(targetW * ratio);
    targetH = Math.round(targetH * ratio);
  }

  targetCanvas.width = targetW;
  targetCanvas.height = targetH;

  const ctx = targetCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, targetW, targetH);

  ctx.save();
  ctx.translate(targetW / 2, targetH / 2);
  let scaleX = flipH ? -1 : 1;
  let scaleY = flipV ? -1 : 1;
  ctx.scale(scaleX, scaleY);
  if (rotation !== 0) {
    ctx.rotate((rotation * Math.PI) / 180);
  }

  const drawW = is90or270Swap ? targetH : targetW;
  const drawH = is90or270Swap ? targetW : targetH;

  ctx.drawImage(image, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

