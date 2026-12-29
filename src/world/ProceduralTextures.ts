import * as THREE from 'three';

export interface CityTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  limestoneMap: THREE.CanvasTexture;
  limestoneBump: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  woodRampMap: THREE.CanvasTexture;
  windowMap: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function toTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates realistic, seamless procedural PBR textures for Bin City:
 * weathered Baku asphalt, travertine flagstone sidewalks, carved Aglay limestone blocks,
 * multi-pane architectural windows, park turf, and weathered wooden ramp planks.
 */
export function createCityTextures(): CityTextureSet {
  // 1. WEATHERED ASPHALT (aggregate grain, tire tracks, subtle hairline cracks)
  const [ac, actx] = makeCanvas(512, 512);
  const [ab, abctx] = makeCanvas(512, 512);
  actx.fillStyle = '#2b2f36';
  actx.fillRect(0, 0, 512, 512);
  abctx.fillStyle = '#808080';
  abctx.fillRect(0, 0, 512, 512);

  // Subtle worn tire bands
  const grad = actx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, 'rgba(18,20,24,0.22)');
  grad.addColorStop(0.24, 'rgba(56,60,68,0.18)');
  grad.addColorStop(0.5, 'rgba(20,22,26,0.24)');
  grad.addColorStop(0.76, 'rgba(56,60,68,0.18)');
  grad.addColorStop(1, 'rgba(18,20,24,0.22)');
  actx.fillStyle = grad;
  actx.fillRect(0, 0, 512, 512);

  // Mineral aggregate speckles
  for (let i = 0; i < 9000; i++) {
    const x = (i * 73) % 512;
    const y = ((i * 197) + Math.floor(i / 7) * 31) % 512;
    const v = 32 + (i % 44);
    actx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    actx.fillRect(x, y, 2, 2);
    const bv = 95 + (i % 65);
    abctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    abctx.fillRect(x, y, 2, 2);
  }
  // Subtle tar cracks
  actx.strokeStyle = 'rgba(14,16,18,0.55)';
  actx.lineWidth = 1.5;
  for (let k = 0; k < 5; k++) {
    actx.beginPath();
    let cx = 60 + k * 95;
    let cy = 0;
    actx.moveTo(cx, cy);
    for (let s = 0; s < 10; s++) {
      cx += Math.sin(k * 7 + s * 2.1) * 18;
      cy += 52;
      actx.lineTo(cx, cy);
    }
    actx.stroke();
  }

  // 2. BAKU TRAVERTINE FLAGSTONE SIDEWALK
  const [sc, sctx] = makeCanvas(512, 512);
  const [sb, sbctx] = makeCanvas(512, 512);
  sctx.fillStyle = '#9f9687';
  sctx.fillRect(0, 0, 512, 512);
  sbctx.fillStyle = '#383838';
  sbctx.fillRect(0, 0, 512, 512);

  const tile = 64;
  for (let gy = 0; gy < 8; gy++) {
    const offset = (gy % 2) * (tile / 2);
    for (let gx = -1; gx < 9; gx++) {
      const px = gx * tile + offset;
      const py = gy * tile;
      const shade = ((gx * 17 + gy * 31) & 15) - 7;
      sctx.fillStyle = `rgb(${198 + shade},${188 + shade},${168 + shade})`;
      sctx.fillRect(px + 2, py + 2, tile - 4, tile - 4);
      sbctx.fillStyle = `rgb(${175 + shade * 2},${175 + shade * 2},${175 + shade * 2})`;
      sbctx.fillRect(px + 2, py + 2, tile - 4, tile - 4);
    }
  }
  for (let i = 0; i < 3200; i++) {
    const x = (i * 113) % 512;
    const y = (i * 251) % 512;
    sctx.fillStyle = i % 2 === 0 ? 'rgba(110,98,82,0.14)' : 'rgba(245,238,224,0.14)';
    sctx.fillRect(x, y, 3, 2);
  }

  // 3. CARVED BAKU AGLAY LIMESTONE FACADE (ashlar stone masonry blocks)
  const [lc, lctx] = makeCanvas(512, 512);
  const [lb, lbctx] = makeCanvas(512, 512);
  lctx.fillStyle = '#a89375';
  lctx.fillRect(0, 0, 512, 512);
  lbctx.fillStyle = '#353535';
  lbctx.fillRect(0, 0, 512, 512);

  const bw = 128;
  const bh = 64;
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * (bw / 2);
    for (let col = -1; col < 5; col++) {
      const x = col * bw + off;
      const y = row * bh;
      const tone = ((row * 19 + col * 29) % 18) - 9;
      lctx.fillStyle = `rgb(${227 + tone},${206 + tone},${171 + tone})`;
      lctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      // Warm sunlit top bevel
      lctx.fillStyle = 'rgba(255,248,232,0.28)';
      lctx.fillRect(x + 2, y + 2, bw - 4, 4);
      // Subtle lower shadow
      lctx.fillStyle = 'rgba(120,96,65,0.18)';
      lctx.fillRect(x + 2, y + bh - 6, bw - 4, 4);

      lbctx.fillStyle = `rgb(${190 + tone * 2},${190 + tone * 2},${190 + tone * 2})`;
      lbctx.fillRect(x + 3, y + 3, bw - 6, bh - 6);
    }
  }
  for (let i = 0; i < 4500; i++) {
    const x = (i * 89) % 512;
    const y = (i * 179) % 512;
    lctx.fillStyle = i % 3 === 0 ? 'rgba(135,112,80,0.12)' : 'rgba(255,248,235,0.12)';
    lctx.fillRect(x, y, 2, 2);
  }

  // 4. LUSH PARK TURF
  const [gc, gctx] = makeCanvas(256, 256);
  gctx.fillStyle = '#3d703b';
  gctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5500; i++) {
    const x = (i * 67) % 256;
    const y = (i * 149) % 256;
    const green = 94 + (i % 48);
    gctx.fillStyle = `rgb(${48 + (i % 24)},${green},${44 + (i % 20)})`;
    gctx.fillRect(x, y, 2, 4);
  }

  // 5. WOODEN RAMP PLANKS
  const [wc, wctx] = makeCanvas(256, 256);
  wctx.fillStyle = '#9c6835';
  wctx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const py = p * 32;
    wctx.fillStyle = p % 2 === 0 ? '#a8703b' : '#925f2f';
    wctx.fillRect(0, py + 2, 256, 29);
    wctx.fillStyle = '#4e3116';
    wctx.fillRect(0, py, 256, 2);
  }

  // 6. MULTI-PANE BAKU ARCHED WINDOW TEXTURE (curtains, panes, frame mullions)
  const [winc, winctx] = makeCanvas(128, 192);
  // Warm stone outer frame
  winctx.fillStyle = '#cbb38f';
  winctx.fillRect(0, 0, 128, 192);
  // Deep interior glass gradient
  const wg = winctx.createLinearGradient(0, 12, 0, 180);
  wg.addColorStop(0, '#304963');
  wg.addColorStop(0.55, '#1d2d3d');
  wg.addColorStop(1, '#3d4c5c');
  winctx.fillStyle = wg;
  winctx.fillRect(12, 14, 104, 164);
  // Subtle interior curtain / light reflection
  winctx.fillStyle = 'rgba(255, 224, 165, 0.25)';
  winctx.fillRect(18, 22, 24, 148);
  winctx.fillRect(86, 22, 24, 148);
  // Diagonal glass reflection glint
  winctx.fillStyle = 'rgba(220, 242, 255, 0.16)';
  winctx.beginPath();
  winctx.moveTo(20, 14);
  winctx.lineTo(54, 14);
  winctx.lineTo(14, 96);
  winctx.lineTo(14, 62);
  winctx.closePath();
  winctx.fill();
  // Dark wooden window mullions
  winctx.fillStyle = '#3b2c20';
  winctx.fillRect(10, 12, 108, 6);
  winctx.fillRect(10, 174, 108, 8);
  winctx.fillRect(10, 12, 6, 170);
  winctx.fillRect(112, 12, 6, 170);
  winctx.fillRect(61, 14, 6, 164);
  winctx.fillRect(12, 74, 104, 6);
  winctx.fillRect(12, 128, 104, 5);

  return {
    asphaltMap: toTexture(ac, 1, 12, true),
    asphaltBump: toTexture(ab, 1, 12, false),
    sidewalkMap: toTexture(sc, 32, 32, true),
    sidewalkBump: toTexture(sb, 32, 32, false),
    limestoneMap: toTexture(lc, 2, 1.5, true),
    limestoneBump: toTexture(lb, 2, 1.5, false),
    grassMap: toTexture(gc, 8, 6, true),
    woodRampMap: toTexture(wc, 2, 3, true),
    windowMap: toTexture(winc, 1, 1, true),
  };
}
