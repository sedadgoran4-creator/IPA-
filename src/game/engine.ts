import { gameAudio, triggerHaptic } from './audio';
import type { Difficulty, GameMode, GamePhase, HudSnapshot, RunStats } from './types';

type PlatformKind = 'solid' | 'moving' | 'fragile' | 'spring';

interface Platform {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  vx: number;
  broken: boolean;
  breakProgress: number;
  springAnim: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  collected: boolean;
  phase: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
  alpha: number;
}

interface ReflexTarget {
  x: number;
  y: number;
  r: number;
  spawnTime: number;
  lifeDuration: number;
  points: number;
  kind: 'normal' | 'bonus';
}

interface DifficultyConfig {
  gravity: number;
  jumpVel: number;
  springVel: number;
  gapMin: number;
  gapMax: number;
  moveSpeed: number;
  fragileChance: number;
  movingChance: number;
  springChance: number;
  reflexRadius: number;
  reflexLife: number;
}

const DIFFICULTY_MAP: Record<Difficulty, DifficultyConfig> = {
  easy: {
    gravity: 1320,
    jumpVel: -670,
    springVel: -1020,
    gapMin: 56,
    gapMax: 102,
    moveSpeed: 72,
    fragileChance: 0.1,
    movingChance: 0.15,
    springChance: 0.18,
    reflexRadius: 42,
    reflexLife: 1.9,
  },
  normal: {
    gravity: 1460,
    jumpVel: -690,
    springVel: -1070,
    gapMin: 64,
    gapMax: 122,
    moveSpeed: 108,
    fragileChance: 0.18,
    movingChance: 0.24,
    springChance: 0.13,
    reflexRadius: 34,
    reflexLife: 1.45,
  },
  hard: {
    gravity: 1620,
    jumpVel: -715,
    springVel: -1120,
    gapMin: 76,
    gapMax: 142,
    moveSpeed: 152,
    fragileChance: 0.25,
    movingChance: 0.34,
    springChance: 0.1,
    reflexRadius: 27,
    reflexLife: 1.05,
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function lerpColor(c1: [number, number, number], c2: [number, number, number], t: number): string {
  const k = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(lerp(c1[0], c2[0], k))}, ${Math.round(lerp(c1[1], c2[1], k))}, ${Math.round(lerp(c1[2], c2[2], k))})`;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onRunComplete: (run: RunStats) => void;

  private width = 420;
  private height = 720;
  private dpr = 1;

  private rafId: number | null = null;
  private lastTime = 0;
  private lastHudPush = 0;
  private fpsSamples: number[] = [];
  private fps = 60;

  private phase: GamePhase = 'TITLE_MENU';
  private mode: GameMode = 'sky_jump';
  private difficulty: Difficulty = 'normal';
  private bestSkyJump = 0;
  private bestReflex = 0;

  // Player state (sky_jump)
  private player = {
    x: 210,
    y: 480,
    vx: 0,
    vy: 0,
    r: 18,
    squashX: 1,
    squashY: 1,
    tilt: 0,
    facing: 1,
    blinkTimer: 0,
    trail: [] as Array<{ x: number; y: number; alpha: number }>,
  };

  private cameraY = 0;
  private maxReachedY = 0;
  private score = 0;
  private starScore = 0;
  private starsCollected = 0;
  private combo = 0;
  private comboMax = 0;
  private comboTimer = 0;
  private shakeTimer = 0;
  private shakeAmp = 0;
  private worldTime = 0;
  private platformIdCounter = 1;

  private platforms: Platform[] = [];
  private stars: Star[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private clouds: Cloud[] = [];
  private bgStars: Array<{ x: number; y: number; s: number; tw: number }> = [];

  // Input state
  private keys = { left: false, right: false };
  private touchDir = 0; // -1, 0, 1 from buttons
  private pointerTargetX: number | null = null;

  // Reflex mode state
  private reflexTimeLeft = 30;
  private reflexTarget: ReflexTarget | null = null;
  private reflexHits = 0;
  private reflexMisses = 0;
  private reflexReactions: number[] = [];
  private reflexBestReaction = 0;
  private reflexStreak = 0;
  private reflexRings: Array<{ x: number; y: number; r: number; color: string; life: number; maxLife: number }> = [];

  private lastRun: RunStats | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onRunComplete: (run: RunStats) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;
    this.onRunComplete = onRunComplete;

    this.initAmbient();
    this.resize();
    this.resetWorld();
    this.startLoop();
  }

  public setBestScores(skyJump: number, reflex: number): void {
    this.bestSkyJump = skyJump;
    this.bestReflex = reflex;
    this.pushHud(true);
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    this.phase = 'TITLE_MENU';
    this.resetWorld();
    this.pushHud(true);
  }

  public setDifficulty(diff: Difficulty): void {
    this.difficulty = diff;
    if (this.phase === 'TITLE_MENU') {
      this.resetWorld();
    }
    this.pushHud(true);
  }

  public setKey(dir: 'left' | 'right', pressed: boolean): void {
    this.keys[dir] = pressed;
    if (pressed) this.pointerTargetX = null;
  }

  public setTouchButtonDir(dir: -1 | 0 | 1): void {
    this.touchDir = dir;
    if (dir !== 0) this.pointerTargetX = null;
  }

  public handlePointerDown(clientX: number, clientY: number): void {
    gameAudio.unlock();
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    if (this.mode === 'reflex_tap' && this.phase === 'PLAYING') {
      this.handleReflexTap(x, y);
      return;
    }

    if (this.mode === 'sky_jump' && this.phase === 'PLAYING') {
      this.pointerTargetX = x;
    }
  }

  public handlePointerMove(clientX: number): void {
    if (this.mode === 'sky_jump' && this.phase === 'PLAYING' && this.pointerTargetX !== null) {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerTargetX = clientX - rect.left;
    }
  }

  public handlePointerUp(): void {
    this.pointerTargetX = null;
  }

  public startGame(): void {
    gameAudio.unlock();
    gameAudio.click();
    this.resetWorld();
    this.phase = 'PLAYING';
    if (this.mode === 'sky_jump') {
      this.player.vy = DIFFICULTY_MAP[this.difficulty].jumpVel;
      gameAudio.jump();
    } else {
      this.spawnReflexTarget();
    }
    this.pushHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.pushHud(true);
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastTime = performance.now();
      this.pushHud(true);
    }
  }

  public returnToMenu(): void {
    this.phase = 'TITLE_MENU';
    this.resetWorld();
    this.pushHud(true);
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(280, Math.floor(rect.width));
    const h = Math.max(360, Math.floor(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    if (this.phase === 'TITLE_MENU') {
      this.player.x = w * 0.5;
      if (this.platforms.length > 0) {
        this.platforms[0].x = Math.max(0, Math.min(w - this.platforms[0].w, w * 0.5 - this.platforms[0].w * 0.5));
      }
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private initAmbient(): void {
    this.clouds = Array.from({ length: 7 }, (_, i) => ({
      x: Math.random(),
      y: (i / 7) * 0.95,
      scale: 0.65 + Math.random() * 0.85,
      speed: 0.008 + Math.random() * 0.014,
      alpha: 0.35 + Math.random() * 0.4,
    }));
    this.bgStars = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 1 + Math.random() * 2,
      tw: Math.random() * Math.PI * 2,
    }));
  }

  private resetWorld(): void {
    this.score = 0;
    this.starScore = 0;
    this.starsCollected = 0;
    this.combo = 0;
    this.comboMax = 0;
    this.comboTimer = 0;
    this.shakeTimer = 0;
    this.shakeAmp = 0;
    this.particles = [];
    this.floatingTexts = [];
    this.reflexRings = [];
    this.platforms = [];
    this.stars = [];
    this.keys = { left: false, right: false };
    this.touchDir = 0;
    this.pointerTargetX = null;

    // Sky jump setup
    const playW = Math.min(this.width, 520);
    const laneLeft = (this.width - playW) * 0.5;
    this.player.x = this.width * 0.5;
    this.player.y = this.height * 0.68;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.squashX = 1;
    this.player.squashY = 1;
    this.player.tilt = 0;
    this.player.trail = [];
    this.cameraY = 0;
    this.maxReachedY = this.player.y;

    // Starter solid platform right under player
    const baseW = Math.min(126, playW * 0.34);
    this.platforms.push({
      id: this.platformIdCounter++,
      x: this.width * 0.5 - baseW * 0.5,
      y: this.height * 0.74,
      w: baseW,
      h: 15,
      kind: 'solid',
      vx: 0,
      broken: false,
      breakProgress: 0,
      springAnim: 0,
    });

    // Generate upward platforms
    let highestY = this.height * 0.74;
    while (highestY > -this.height * 0.5) {
      highestY = this.spawnPlatformAbove(highestY, laneLeft, playW);
    }

    // Reflex mode setup
    this.reflexTimeLeft = 30;
    this.reflexHits = 0;
    this.reflexMisses = 0;
    this.reflexReactions = [];
    this.reflexBestReaction = 0;
    this.reflexStreak = 0;
    this.reflexTarget = null;
  }

  private getLaneBounds(): { left: number; right: number; width: number } {
    const laneW = Math.min(this.width, 520);
    const left = (this.width - laneW) * 0.5;
    return { left, right: left + laneW, width: laneW };
  }

  private spawnPlatformAbove(prevY: number, laneLeft: number, laneW: number): number {
    const cfg = DIFFICULTY_MAP[this.difficulty];
    const progress = Math.min(1, Math.max(0, (this.height * 0.74 - prevY) / 9000));
    const gap = lerp(cfg.gapMin, cfg.gapMax, progress * 0.65 + Math.random() * 0.35);
    const y = prevY - gap;

    const w = Math.max(66, Math.min(104, laneW * 0.22) - progress * 16);
    const pad = 16;
    const x = laneLeft + pad + Math.random() * Math.max(20, laneW - w - pad * 2);

    const roll = Math.random();
    let kind: PlatformKind = 'solid';
    let vx = 0;

    if (roll < cfg.springChance) {
      kind = 'spring';
    } else if (roll < cfg.springChance + cfg.fragileChance) {
      kind = 'fragile';
    } else if (roll < cfg.springChance + cfg.fragileChance + cfg.movingChance * (0.4 + progress * 0.8)) {
      kind = 'moving';
      vx = (Math.random() < 0.5 ? -1 : 1) * cfg.moveSpeed * (0.85 + progress * 0.5);
    }

    this.platforms.push({
      id: this.platformIdCounter++,
      x,
      y,
      w,
      h: 14,
      kind,
      vx,
      broken: false,
      breakProgress: 0,
      springAnim: 0,
    });

    // Spawn collectible star occasionally
    if (kind !== 'fragile' && Math.random() < 0.34) {
      this.stars.push({
        x: x + w * 0.5,
        y: y - 34,
        r: 10,
        collected: false,
        phase: Math.random() * Math.PI * 2,
      });
    }

    return y;
  }

  private spawnParticles(x: number, y: number, color: string, count = 10, speed = 220): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const mag = (0.3 + Math.random() * 0.7) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * mag,
        vy: Math.sin(ang) * mag - 40,
        size: 3 + Math.random() * 4,
        color,
        alpha: 1,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.25,
      });
    }
  }

  private spawnText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -65,
      text,
      color,
      life: 0,
      maxLife: 0.75,
    });
  }

  private spawnReflexTarget(): void {
    const cfg = DIFFICULTY_MAP[this.difficulty];
    const isBonus = Math.random() < 0.22;
    const r = isBonus ? Math.max(22, cfg.reflexRadius - 6) : cfg.reflexRadius;
    const marginX = Math.max(r + 22, 48);
    const marginTop = 92;
    const marginBottom = 70;
    const x = marginX + Math.random() * Math.max(40, this.width - marginX * 2);
    const y = marginTop + Math.random() * Math.max(40, this.height - marginTop - marginBottom);

    this.reflexTarget = {
      x,
      y,
      r,
      spawnTime: this.worldTime,
      lifeDuration: isBonus ? cfg.reflexLife * 0.85 : cfg.reflexLife,
      points: isBonus ? 25 : 10,
      kind: isBonus ? 'bonus' : 'normal',
    };
  }

  private handleReflexTap(x: number, y: number): void {
    if (!this.reflexTarget) return;
    const dist = Math.hypot(x - this.reflexTarget.x, y - this.reflexTarget.y);
    if (dist <= this.reflexTarget.r + 14) {
      const reactionMs = Math.max(80, Math.round((this.worldTime - this.reflexTarget.spawnTime) * 1000));
      this.reflexReactions.push(reactionMs);
      if (this.reflexBestReaction === 0 || reactionMs < this.reflexBestReaction) {
        this.reflexBestReaction = reactionMs;
      }
      this.reflexHits++;
      this.reflexStreak++;
      this.combo = this.reflexStreak;
      this.comboMax = Math.max(this.comboMax, this.reflexStreak);

      const speedBonus = reactionMs < 380 ? 10 : reactionMs < 550 ? 5 : 0;
      const gained = this.reflexTarget.points + speedBonus;
      this.score += gained;

      const color = this.reflexTarget.kind === 'bonus' ? '#F59E0B' : '#10B981';
      this.spawnParticles(this.reflexTarget.x, this.reflexTarget.y, color, 12, 240);
      this.reflexRings.push({
        x: this.reflexTarget.x,
        y: this.reflexTarget.y,
        r: this.reflexTarget.r,
        color,
        life: 0,
        maxLife: 0.35,
      });
      this.spawnText(this.reflexTarget.x, this.reflexTarget.y - 20, `${reactionMs} ms`, '#0F172A');
      gameAudio.tapHit(this.reflexStreak);
      triggerHaptic(10);
      this.spawnReflexTarget();
    } else {
      this.reflexMisses++;
      this.reflexStreak = 0;
      this.combo = 0;
      this.reflexRings.push({
        x,
        y,
        r: 18,
        color: '#F43F5E',
        life: 0,
        maxLife: 0.3,
      });
      this.spawnText(x, y - 16, 'هەڵە', '#E11D48');
      gameAudio.tapMiss();
    }
    this.pushHud(true);
  }

  private finishRun(): void {
    this.phase = 'GAME_OVER';
    gameAudio.gameOver();
    triggerHaptic(30);

    const avgMs =
      this.reflexReactions.length > 0
        ? Math.round(this.reflexReactions.reduce((a, b) => a + b, 0) / this.reflexReactions.length)
        : 0;
    const totalAttempts = this.reflexHits + this.reflexMisses;
    const accuracy = totalAttempts > 0 ? Math.round((this.reflexHits / totalAttempts) * 100) : 0;

    const run: RunStats = {
      mode: this.mode,
      difficulty: this.difficulty,
      score: Math.round(this.score),
      stars: this.starsCollected,
      height: Math.max(0, Math.round((this.height * 0.74 - this.maxReachedY) / 10)),
      comboMax: this.comboMax,
      avgReactionMs: this.mode === 'reflex_tap' ? avgMs : undefined,
      bestReactionMs: this.mode === 'reflex_tap' ? this.reflexBestReaction : undefined,
      accuracy: this.mode === 'reflex_tap' ? accuracy : undefined,
      hits: this.mode === 'reflex_tap' ? this.reflexHits : undefined,
      misses: this.mode === 'reflex_tap' ? this.reflexMisses : undefined,
      timestamp: Date.now(),
    };

    this.lastRun = run;
    if (this.mode === 'sky_jump') {
      this.bestSkyJump = Math.max(this.bestSkyJump, run.score);
    } else {
      this.bestReflex = Math.max(this.bestReflex, run.score);
    }
    this.onRunComplete(run);
    this.pushHud(true);
  }

  private startLoop(): void {
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      if (rawDt > 0) {
        this.fpsSamples.push(1 / rawDt);
        if (this.fpsSamples.length > 24) this.fpsSamples.shift();
        this.fps = Math.round(
          this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length
        );
      }

      this.update(dt);
      this.render();

      if (now - this.lastHudPush > 75) {
        this.pushHud(false);
        this.lastHudPush = now;
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private pushHud(force: boolean): void {
    if (!force && this.phase === 'PAUSED') return;
    const avgMs =
      this.reflexReactions.length > 0
        ? Math.round(this.reflexReactions.reduce((a, b) => a + b, 0) / this.reflexReactions.length)
        : 0;
    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      difficulty: this.difficulty,
      score: Math.round(this.score),
      bestScore: this.mode === 'sky_jump' ? this.bestSkyJump : this.bestReflex,
      stars: this.starsCollected,
      height: Math.max(0, Math.round((this.height * 0.74 - this.maxReachedY) / 10)),
      combo: this.combo,
      fps: this.fps,
      timeLeft: Math.max(0, this.reflexTimeLeft),
      avgReactionMs: avgMs,
      bestReactionMs: this.reflexBestReaction,
      hits: this.reflexHits,
      misses: this.reflexMisses,
      lastRun: this.lastRun,
    });
  }

  private update(dt: number): void {
    this.worldTime += dt;

    // Clouds drift gently in every state
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > 1.25) c.x = -0.25;
    }

    // Update particles & floating texts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      p.alpha = Math.max(0, 1 - p.life / p.maxLife);
      if (p.life >= p.maxLife) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life += dt;
      ft.y += ft.vy * dt;
      if (ft.life >= ft.maxLife) this.floatingTexts.splice(i, 1);
    }

    for (let i = this.reflexRings.length - 1; i >= 0; i--) {
      const rg = this.reflexRings[i];
      rg.life += dt;
      rg.r += 90 * dt;
      if (rg.life >= rg.maxLife) this.reflexRings.splice(i, 1);
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    if (this.phase === 'TITLE_MENU') {
      // Gentle idle hover preview on title screen
      this.player.y = this.height * 0.62 + Math.sin(this.worldTime * 3.1) * 14;
      this.player.tilt = Math.sin(this.worldTime * 1.6) * 0.08;
      this.player.blinkTimer = (this.player.blinkTimer + dt) % 4.2;
      return;
    }

    if (this.phase !== 'PLAYING') return;

    if (this.mode === 'reflex_tap') {
      this.reflexTimeLeft -= dt;
      if (this.reflexTimeLeft <= 0) {
        this.reflexTimeLeft = 0;
        this.finishRun();
        return;
      }
      if (
        this.reflexTarget &&
        this.worldTime - this.reflexTarget.spawnTime >= this.reflexTarget.lifeDuration
      ) {
        this.reflexMisses++;
        this.reflexStreak = 0;
        this.combo = 0;
        this.spawnText(this.reflexTarget.x, this.reflexTarget.y, 'درەنگ', '#E11D48');
        this.spawnReflexTarget();
      }
      return;
    }

    // Sky Jump physics
    const cfg = DIFFICULTY_MAP[this.difficulty];
    const lane = this.getLaneBounds();

    // Horizontal control
    let desiredVx = 0;
    const moveSpeed = 390;
    if (this.keys.left || this.touchDir === -1) desiredVx -= moveSpeed;
    if (this.keys.right || this.touchDir === 1) desiredVx += moveSpeed;

    if (desiredVx === 0 && this.pointerTargetX !== null) {
      const diff = this.pointerTargetX - this.player.x;
      if (Math.abs(diff) > 6) {
        desiredVx = Math.max(-moveSpeed * 1.2, Math.min(moveSpeed * 1.2, diff * 7.5));
      }
    }

    this.player.vx = lerp(this.player.vx, desiredVx, 1 - Math.exp(-16 * dt));
    if (Math.abs(this.player.vx) > 25) {
      this.player.facing = this.player.vx > 0 ? 1 : -1;
    }

    const prevY = this.player.y;
    this.player.x += this.player.vx * dt;
    this.player.vy += cfg.gravity * dt;
    this.player.y += this.player.vy * dt;

    // Horizontal lane wrap-around
    if (this.player.x < lane.left - this.player.r) {
      this.player.x = lane.right + this.player.r;
    } else if (this.player.x > lane.right + this.player.r) {
      this.player.x = lane.left - this.player.r;
    }

    // Squash & stretch recovery
    this.player.squashX = lerp(this.player.squashX, 1, 1 - Math.exp(-14 * dt));
    this.player.squashY = lerp(this.player.squashY, 1, 1 - Math.exp(-14 * dt));
    this.player.tilt = lerp(this.player.tilt, this.player.vx * 0.0009, 1 - Math.exp(-12 * dt));
    this.player.blinkTimer = (this.player.blinkTimer + dt) % 4.2;

    // Trail
    this.player.trail.push({ x: this.player.x, y: this.player.y, alpha: 0.45 });
    if (this.player.trail.length > 9) this.player.trail.shift();
    for (const t of this.player.trail) t.alpha *= 0.86;

    // Moving platforms & break animations
    for (const pl of this.platforms) {
      if (pl.kind === 'moving' && !pl.broken) {
        pl.x += pl.vx * dt;
        if (pl.x <= lane.left + 8) {
          pl.x = lane.left + 8;
          pl.vx = Math.abs(pl.vx);
        } else if (pl.x + pl.w >= lane.right - 8) {
          pl.x = lane.right - 8 - pl.w;
          pl.vx = -Math.abs(pl.vx);
        }
      }
      if (pl.broken) pl.breakProgress += dt * 3;
      if (pl.springAnim > 0) pl.springAnim = Math.max(0, pl.springAnim - dt * 5);
    }

    // Platform collision only when descending
    if (this.player.vy > 0) {
      const footPrev = prevY + this.player.r;
      const footNow = this.player.y + this.player.r;

      for (const pl of this.platforms) {
        if (pl.broken) continue;
        const withinX =
          this.player.x + this.player.r * 0.68 > pl.x &&
          this.player.x - this.player.r * 0.68 < pl.x + pl.w;
        const crossedTop = footPrev <= pl.y + 10 && footNow >= pl.y;

        if (withinX && crossedTop) {
          this.player.y = pl.y - this.player.r;
          if (pl.kind === 'spring') {
            this.player.vy = cfg.springVel;
            pl.springAnim = 1;
            this.player.squashX = 0.72;
            this.player.squashY = 1.38;
            this.shakeTimer = 0.14;
            this.shakeAmp = 4;
            this.spawnParticles(this.player.x, pl.y, '#10B981', 14, 240);
            this.spawnText(this.player.x, pl.y - 26, 'بازدانی خێرا!', '#059669');
            gameAudio.spring();
            triggerHaptic(18);
          } else {
            this.player.vy = cfg.jumpVel;
            this.player.squashX = 1.24;
            this.player.squashY = 0.78;
            this.spawnParticles(
              this.player.x,
              pl.y,
              pl.kind === 'fragile' ? '#F43F5E' : '#FFFFFF',
              pl.kind === 'fragile' ? 12 : 5,
              130
            );
            if (pl.kind === 'fragile') {
              pl.broken = true;
              gameAudio.crack();
              triggerHaptic(8);
            } else {
              gameAudio.jump();
            }
          }
          break;
        }
      }
    }

    // Star pickup
    for (const s of this.stars) {
      if (s.collected) continue;
      s.phase += dt * 4;
      const dist = Math.hypot(this.player.x - s.x, this.player.y - s.y);
      if (dist < this.player.r + s.r + 8) {
        s.collected = true;
        this.starsCollected++;
        this.combo++;
        this.comboMax = Math.max(this.comboMax, this.combo);
        this.comboTimer = 3.2;
        const pts = 15 + Math.min(this.combo - 1, 5) * 5;
        this.starScore += pts;
        this.spawnParticles(s.x, s.y, '#F59E0B', 11, 200);
        this.spawnText(s.x, s.y - 16, `+${pts}`, '#D97706');
        gameAudio.star(this.combo);
        triggerHaptic(10);
      }
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Camera tracking upward only
    if (this.player.y < this.maxReachedY) {
      this.maxReachedY = this.player.y;
    }
    const targetCam = this.maxReachedY - this.height * 0.42;
    if (targetCam < this.cameraY) {
      this.cameraY = lerp(this.cameraY, targetCam, 1 - Math.exp(-10 * dt));
    }

    // Score is altitude + collected stars
    const altPoints = Math.max(0, Math.round((this.height * 0.74 - this.maxReachedY) / 10));
    this.score = altPoints + this.starScore;

    // Recycle and spawn platforms above
    let minY = Infinity;
    for (const pl of this.platforms) {
      if (pl.y < minY) minY = pl.y;
    }
    while (minY > this.cameraY - this.height * 0.65) {
      minY = this.spawnPlatformAbove(minY, lane.left, lane.width);
    }

    this.platforms = this.platforms.filter((pl) => pl.y < this.cameraY + this.height + 80);
    this.stars = this.stars.filter((st) => !st.collected && st.y < this.cameraY + this.height + 60);

    // Fall out check
    if (this.player.y - this.cameraY > this.height + 46) {
      this.finishRun();
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.save();

    if (this.shakeTimer > 0) {
      const mag = this.shakeAmp * (this.shakeTimer / 0.14);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    // Dynamic altitude sky gradient
    const altProgress =
      this.mode === 'sky_jump'
        ? Math.min(1, Math.max(0, (this.height * 0.74 - this.maxReachedY) / 4800))
        : 0.08;

    const topCol =
      altProgress < 0.5
        ? lerpColor([186, 224, 248], [251, 207, 155], altProgress * 2)
        : lerpColor([251, 207, 155], [22, 34, 58], (altProgress - 0.5) * 2);
    const botCol =
      altProgress < 0.5
        ? lerpColor([238, 246, 252], [253, 236, 212], altProgress * 2)
        : lerpColor([253, 236, 212], [58, 72, 104], (altProgress - 0.5) * 2);

    const skyGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    skyGrad.addColorStop(0, topCol);
    skyGrad.addColorStop(1, botCol);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Twinkling night stars at higher altitude
    if (altProgress > 0.48) {
      const starAlpha = (altProgress - 0.48) / 0.52;
      for (const st of this.bgStars) {
        const pulse = 0.45 + 0.55 * Math.sin(this.worldTime * 2.5 + st.tw);
        ctx.fillStyle = `rgba(255, 255, 255, ${starAlpha * pulse * 0.85})`;
        ctx.beginPath();
        ctx.arc(st.x * this.width, st.y * this.height, st.s, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Parallax clouds
    for (const c of this.clouds) {
      const cx = c.x * this.width;
      const cy = ((c.y * this.height - this.cameraY * 0.14) % (this.height + 160) + (this.height + 160)) % (this.height + 160) - 80;
      const cloudFade = Math.max(0.12, 1 - altProgress * 0.72);
      ctx.fillStyle = `rgba(255, 255, 255, ${c.alpha * cloudFade})`;
      const s = c.scale * 34;
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.65, 0, Math.PI * 2);
      ctx.arc(cx - s * 0.55, cy + s * 0.12, s * 0.48, 0, Math.PI * 2);
      ctx.arc(cx + s * 0.55, cy + s * 0.14, s * 0.52, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle play lane guides on wide desktop screens
    const lane = this.getLaneBounds();
    if (this.width > 560 && this.mode === 'sky_jump') {
      ctx.strokeStyle = altProgress > 0.65 ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(lane.left, 0);
      ctx.lineTo(lane.left, this.height);
      ctx.moveTo(lane.right, 0);
      ctx.lineTo(lane.right, this.height);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (this.mode === 'reflex_tap') {
      this.renderReflexMode(ctx);
    } else {
      this.renderSkyJumpMode(ctx);
    }

    // Particles
    for (const p of this.particles) {
      const py = this.mode === 'sky_jump' ? p.y - this.cameraY : p.y;
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating score / reaction texts
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of this.floatingTexts) {
      const fy = this.mode === 'sky_jump' ? ft.y - this.cameraY : ft.y;
      const alpha = Math.max(0, 1 - ft.life / ft.maxLife);
      ctx.globalAlpha = alpha;
      ctx.font = '700 15px "Outfit", "Vazirmatn", sans-serif';
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, fy);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  private renderSkyJumpMode(ctx: CanvasRenderingContext2D): void {
    // Platforms
    for (const pl of this.platforms) {
      const py = pl.y - this.cameraY;
      if (py < -40 || py > this.height + 40) continue;

      ctx.save();
      if (pl.broken) {
        ctx.globalAlpha = Math.max(0, 1 - pl.breakProgress);
        ctx.translate(0, pl.breakProgress * 36);
      }

      // Soft contact shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      this.roundRect(ctx, pl.x, py + 4, pl.w, pl.h, 7);
      ctx.fill();

      // Platform fill
      if (pl.kind === 'solid') {
        ctx.fillStyle = '#FFFFFF';
        this.roundRect(ctx, pl.x, py, pl.w, pl.h, 7);
        ctx.fill();
        ctx.fillStyle = '#CBD5E1';
        this.roundRect(ctx, pl.x, py + pl.h - 4, pl.w, 4, 4);
        ctx.fill();
      } else if (pl.kind === 'moving') {
        ctx.fillStyle = '#0EA5E9';
        this.roundRect(ctx, pl.x, py, pl.w, pl.h, 7);
        ctx.fill();
        ctx.fillStyle = '#7DD3FC';
        this.roundRect(ctx, pl.x + 8, py + 3, pl.w - 16, 4, 2);
        ctx.fill();
      } else if (pl.kind === 'fragile') {
        ctx.fillStyle = '#FB7185';
        this.roundRect(ctx, pl.x, py, pl.w, pl.h, 7);
        ctx.fill();
        // Crack line
        ctx.strokeStyle = '#881337';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pl.x + pl.w * 0.45, py);
        ctx.lineTo(pl.x + pl.w * 0.52, py + pl.h * 0.55);
        ctx.lineTo(pl.x + pl.w * 0.43, py + pl.h);
        ctx.stroke();
      } else if (pl.kind === 'spring') {
        ctx.fillStyle = '#FFFFFF';
        this.roundRect(ctx, pl.x, py, pl.w, pl.h, 7);
        ctx.fill();
        const springLift = pl.springAnim * 10;
        const padW = pl.w * 0.56;
        const padX = pl.x + (pl.w - padW) * 0.5;
        ctx.fillStyle = '#10B981';
        this.roundRect(ctx, padX, py - 6 - springLift, padW, 8, 4);
        ctx.fill();
      }
      ctx.restore();
    }

    // Collectible Stars
    for (const s of this.stars) {
      if (s.collected) continue;
      const sy = s.y - this.cameraY + Math.sin(s.phase) * 4;
      if (sy < -30 || sy > this.height + 30) continue;

      ctx.save();
      ctx.translate(s.x, sy);
      ctx.rotate(Math.sin(s.phase * 0.5) * 0.2);

      // Soft warm glow
      ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
      ctx.beginPath();
      ctx.arc(0, 0, s.r + 5, 0, Math.PI * 2);
      ctx.fill();

      // 5-point star
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? s.r + 1 : s.r * 0.46;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(-1, -1, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Slipstream trail
    for (const t of this.player.trail) {
      ctx.fillStyle = `rgba(15, 23, 42, ${t.alpha * 0.14})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - this.cameraY, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Expressive glider / sky bird hero
    const px = this.player.x;
    const py = this.player.y - this.cameraY;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(this.player.tilt);
    ctx.scale(this.player.squashX, this.player.squashY);

    // Subtle feet/fins
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.ellipse(-6, 16, 4.5, 3, -0.2, 0, Math.PI * 2);
    ctx.ellipse(6, 16, 4.5, 3, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Wings
    const wingY = this.player.vy < 0 ? -3 : 4;
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(-16, wingY, 9, 5.5, this.player.vy < 0 ? -0.45 : 0.35, 0, Math.PI * 2);
    ctx.ellipse(16, wingY, 9, 5.5, this.player.vy < 0 ? 0.45 : -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();

    // Belly highlight
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.ellipse(0, 4.5, 11.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crest feather
    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(-5, -24);
    ctx.lineTo(5, -21);
    ctx.closePath();
    ctx.fill();

    // Eyes
    const blinking = this.player.blinkTimer > 4.02;
    const eyeShift = this.player.facing * 2;
    if (blinking) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8 + eyeShift, -4);
      ctx.lineTo(-3 + eyeShift, -4);
      ctx.moveTo(3 + eyeShift, -4);
      ctx.lineTo(8 + eyeShift, -4);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-5.5 + eyeShift, -4, 2.8, 0, Math.PI * 2);
      ctx.arc(5.5 + eyeShift, -4, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-4.7 + eyeShift, -5, 1, 0, Math.PI * 2);
      ctx.arc(6.3 + eyeShift, -5, 1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Beak
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(eyeShift - 3.5, 0.5);
    ctx.lineTo(eyeShift + 3.5, 0.5);
    ctx.lineTo(eyeShift, 6.2);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private renderReflexMode(ctx: CanvasRenderingContext2D): void {
    // Expand rings
    for (const rg of this.reflexRings) {
      const alpha = Math.max(0, 1 - rg.life / rg.maxLife);
      ctx.strokeStyle = rg.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (!this.reflexTarget) {
      // Gentle preview disc on title screen
      const cx = this.width * 0.5;
      const cy = this.height * 0.56;
      const pulse = 1 + Math.sin(this.worldTime * 3.5) * 0.08;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const t = this.reflexTarget;
    const progress = Math.max(0, 1 - (this.worldTime - t.spawnTime) / t.lifeDuration);
    const mainColor = t.kind === 'bonus' ? '#F59E0B' : '#0EA5E9';
    const ringColor = t.kind === 'bonus' ? '#D97706' : '#0284C7';

    // Outer countdown ring
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.stroke();

    // Target body
    ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
    ctx.beginPath();
    ctx.arc(t.x, t.y + 4, t.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = mainColor;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r * 0.52, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = mainColor;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
}
