export interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; size: number; color: string;
  kind: 'dot' | 'spark' | 'ring' | 'note';
  rot: number;
}

/** Réserve de particules sans allocation pendant le jeu. */
export class Particles {
  private readonly pool: Particle[] = [];
  private count = 0;
  constructor(private readonly capacity = 420) {
    for (let i = 0; i < capacity; i++) this.pool.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 1, color: '#fff', kind: 'dot', rot: 0 });
  }

  spawn(x: number, y: number, vx: number, vy: number, life: number, size: number, color: string, kind: Particle['kind'] = 'dot'): void {
    if (this.count >= this.capacity) return;
    const p = this.pool[this.count++] as Particle;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.max = life; p.size = size; p.color = color; p.kind = kind;
    p.rot = Math.random() * Math.PI * 2;
  }

  burst(x: number, y: number, n: number, speed: number, color: string, kind: Particle['kind'] = 'spark'): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.65);
      this.spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, 0.35 + Math.random() * 0.35, 2 + Math.random() * 4, color, kind);
    }
  }

  update(dt: number): void {
    let i = 0;
    while (i < this.count) {
      const p = this.pool[i] as Particle;
      p.life -= dt;
      if (p.life <= 0) {
        this.count--;
        this.pool[i] = this.pool[this.count] as Particle;
        this.pool[this.count] = p;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 3 * dt;
      p.vy = p.vy * (1 - 3 * dt) + (p.kind === 'note' ? -40 : 260) * dt;
      p.rot += dt * 4;
      i++;
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.count; i++) {
      const p = this.pool[i] as Particle;
      const k = p.life / p.max;
      g.globalAlpha = Math.min(1, k * 1.6);
      g.fillStyle = p.color;
      g.strokeStyle = p.color;
      if (p.kind === 'spark') {
        g.lineWidth = p.size * 0.6;
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
        g.stroke();
      } else if (p.kind === 'ring') {
        g.lineWidth = 3 * k;
        g.beginPath();
        g.arc(p.x, p.y, p.size * (1.4 - k) * 30, 0, Math.PI * 2);
        g.stroke();
      } else if (p.kind === 'note') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(Math.sin(p.rot) * 0.4);
        g.beginPath();
        g.ellipse(0, 0, p.size * 1.3, p.size, -0.4, 0, Math.PI * 2);
        g.fill();
        g.fillRect(p.size * 0.9, -p.size * 3.2, p.size * 0.35, p.size * 3.2);
        g.restore();
      } else {
        g.beginPath();
        g.arc(p.x, p.y, p.size * k, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  get active(): number {
    return this.count;
  }

  clear(): void {
    this.count = 0;
  }
}
