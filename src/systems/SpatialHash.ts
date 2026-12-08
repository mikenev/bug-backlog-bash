export interface SpatialItem {
  x: number;
  y: number;
  radius: number;
  active: boolean;
}

export class SpatialHash<T extends SpatialItem> {
  private readonly cellSize: number;
  private readonly invCellSize: number;
  private readonly cells = new Map<number, T[]>();
  private readonly usedKeys: number[] = [];

  constructor(cellSize = 96) {
    this.cellSize = cellSize;
    this.invCellSize = 1 / cellSize;
  }

  private key(cx: number, cy: number): number {
    // Arena is 4000x4000, so cell coords are small positive integers (-50..100).
    return ((cx + 1024) << 16) | ((cy + 1024) & 0xffff);
  }

  clear(): void {
    for (let i = 0; i < this.usedKeys.length; i++) {
      const bucket = this.cells.get(this.usedKeys[i]);
      if (bucket) {
        bucket.length = 0;
      }
    }
    this.usedKeys.length = 0;
  }

  insert(item: T): void {
    const cx = Math.floor(item.x * this.invCellSize);
    const cy = Math.floor(item.y * this.invCellSize);
    const k = this.key(cx, cy);
    let bucket = this.cells.get(k);
    if (!bucket) {
      bucket = [];
      this.cells.set(k, bucket);
    }
    if (bucket.length === 0) {
      this.usedKeys.push(k);
    }
    bucket.push(item);
  }

  queryRadius(x: number, y: number, radius: number, out: T[]): T[] {
    out.length = 0;
    const minCx = Math.floor((x - radius) * this.invCellSize);
    const maxCx = Math.floor((x + radius) * this.invCellSize);
    const minCy = Math.floor((y - radius) * this.invCellSize);
    const maxCy = Math.floor((y + radius) * this.invCellSize);

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.cells.get(this.key(cx, cy));
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i];
          if (!item.active) continue;
          const dx = item.x - x;
          const dy = item.y - y;
          const maxDist = radius + item.radius;
          if (dx * dx + dy * dy <= maxDist * maxDist) {
            out.push(item);
          }
        }
      }
    }
    return out;
  }

  findNearest(x: number, y: number, maxRadius: number): T | null {
    const minCx = Math.floor((x - maxRadius) * this.invCellSize);
    const maxCx = Math.floor((x + maxRadius) * this.invCellSize);
    const minCy = Math.floor((y - maxRadius) * this.invCellSize);
    const maxCy = Math.floor((y + maxRadius) * this.invCellSize);

    let best: T | null = null;
    let bestDistSq = maxRadius * maxRadius;

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.cells.get(this.key(cx, cy));
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i];
          if (!item.active) continue;
          const dx = item.x - x;
          const dy = item.y - y;
          const dSq = dx * dx + dy * dy;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            best = item;
          }
        }
      }
    }
    return best;
  }

  getCellSize(): number {
    return this.cellSize;
  }
}
