/** Presentation-only particles, score popups and camera shake. */
import type { EventBus } from '../core/event-bus.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { GameEvents } from '../world/events.ts';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
}

const COLLECT_COLORS = {
  goldStar: '#ffd700',
  greenStar: '#32cd32',
  blueStar: '#1e90ff',
  purpleStar: '#c77dff',
  redRocket: '#ff5533',
  azureBomb: '#00bfff',
} as const;

export class Effects {
  readonly particles: Particle[] = [];
  readonly popups: Popup[] = [];
  shake = 0;
  hitTint = 0;
  reducedMotion = false;

  burst(at: Vec2, color: string, count: number, speed: number): void {
    const n = Math.max(1, Math.round(this.reducedMotion ? count / 4 : count));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      const life = 0.3 + Math.random() * 0.4;
      this.particles.push({ x: at.x, y: at.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, color });
    }
  }

  popup(at: Vec2, text: string): void {
    this.popups.push({ x: at.x, y: at.y, text, life: 0.8 });
  }

  update(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    for (const p of this.popups) {
      p.y -= 40 * dt;
      p.life -= dt;
    }
    const alive = (list: { life: number }[]): void => {
      let w = 0;
      for (const item of list) if (item.life > 0) list[w++] = item;
      list.length = w;
    };
    alive(this.particles);
    alive(this.popups);
    this.shake = Math.max(0, this.shake - dt);
    this.hitTint = Math.max(0, this.hitTint - dt);
  }

  connect(events: EventBus<GameEvents>, playerPos: () => Vec2): () => void {
    const offs = [
      events.on('collectable:collected', (e) => {
        this.burst(e.pos, COLLECT_COLORS[e.kind], 12, 140);
        if (e.score > 0) this.popup(e.pos, `+${e.score}`);
      }),
      events.on('enemy:killed', (e) => {
        this.burst(e.pos, '#ff8844', 18, 180);
        this.popup(e.pos, `+${e.points}`);
      }),
      events.on('player:hit', () => {
        this.shake = 0.3;
        this.hitTint = 1;
        this.burst(playerPos(), '#ff3355', 16, 160);
      }),
      events.on('boss:phase', () => {
        this.shake = 0.5;
      }),
      events.on('boss:defeated', () => {
        this.shake = 1;
      }),
      events.on('enemy:spawning', (e) => {
        this.burst(e.pos, '#8888ff', 8, 60);
      }),
    ];
    return () => {
      for (const off of offs) off();
    };
  }

  clear(): void {
    this.particles.length = 0;
    this.popups.length = 0;
    this.shake = 0;
    this.hitTint = 0;
  }
}
