import type * as THREE from 'three';
import type { NPCAgent } from '../ai/NPCManager';

export interface MinimapData {
  playerPos: THREE.Vector3;
  playerYaw: number;
  garagePos: THREE.Vector3;
  marketPos: THREE.Vector3;
  restaurantPos: THREE.Vector3;
  parkPos: THREE.Vector3;
  labPos: THREE.Vector3;
  dumpStations: THREE.Vector3[];
  npcs: NPCAgent[];
  truckPos: THREE.Vector3 | null;
}

export class Minimap {
  public readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 140;
    this.canvas.height = 140;
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.ctx = this.canvas.getContext('2d')!;
  }

  render(data: MinimapData): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 1.45; // pixels per meter

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#111720';
    ctx.fillRect(0, 0, w, h);

    const toScreen = (wx: number, wz: number): [number, number] => [
      cx + (wx - data.playerPos.x) * scale,
      cy + (wz - data.playerPos.z) * scale,
    ];

    // Draw main cross streets & ring roads
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 8;
    const [r0x, r0y] = toScreen(0, -56);
    const [r1x, r1y] = toScreen(0, 56);
    ctx.beginPath();
    ctx.moveTo(r0x, r0y);
    ctx.lineTo(r1x, r1y);
    ctx.stroke();

    const [h0x, h0y] = toScreen(-56, 0);
    const [h1x, h1y] = toScreen(56, 0);
    ctx.beginPath();
    ctx.moveTo(h0x, h0y);
    ctx.lineTo(h1x, h1y);
    ctx.stroke();

    // Central Roundabout circle
    const [rbx, rby] = toScreen(0, 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(rbx, rby, 11 * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Recycling Drop-Off Stations (bright glowing cyan squares!)
    for (const ds of data.dumpStations) {
      const [sx, sy] = toScreen(ds.x, ds.z);
      ctx.fillStyle = '#42D9FF';
      ctx.fillRect(sx - 4.5, sy - 4.5, 9, 9);
      ctx.strokeStyle = '#C5FF3D';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx - 4.5, sy - 4.5, 9, 9);
    }

    // Landmarks
    const drawDot = (wx: number, wz: number, color: string, r = 4) => {
      const [sx, sy] = toScreen(wx, wz);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    };

    drawDot(data.garagePos.x, data.garagePos.z, '#C5FF3D', 5);
    drawDot(data.marketPos.x, data.marketPos.z, '#FF8A34', 4.5);
    drawDot(data.restaurantPos.x, data.restaurantPos.z, '#FFD166', 4.5);
    drawDot(data.parkPos.x, data.parkPos.z, '#4ade80', 4.5);
    drawDot(data.labPos.x, data.labPos.z, '#AD65FF', 4.5);

    // NPCs
    for (const n of data.npcs) {
      const col =
        n.state === 'chasing'
          ? '#FF405C'
          : n.isCompanion
            ? '#42D9FF'
            : n.suspicion >= 30
              ? '#FF8A34'
              : 'rgba(245,245,245,0.65)';
      drawDot(n.pos.x, n.pos.z, col, n.state === 'chasing' ? 3.5 : 2.5);
    }

    // Garbage truck
    if (data.truckPos) {
      drawDot(data.truckPos.x, data.truckPos.z, '#FF405C', 6);
    }

    // Player arrow in center
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-data.playerYaw);
    ctx.fillStyle = '#C5FF3D';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
