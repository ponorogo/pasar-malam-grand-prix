// Race simulation: kart physics with drifting, seven AI food-cart rivals that
// follow racing lines and use items, item boxes, boost pads, homing sambal
// rockets, slicks, shields, petasan bombs, laps, positions and the finish.
// Pure simulation — no canvas, no audio — so screenshot scenes can fast-forward it.
import { KART, RACERS, TOTAL_LAPS, WORLD, clamp, lerp, angleDelta, makeRng } from './config.js';
import { TRACK, trackPoint, nearestOnTrack, isOnRoad, gridSlots, itemBoxSpots, boostPadSpots } from './track.js';

const PLAYER_GRID_SLOT = 5; // 6th on the grid: a finish you can cross first, earned

export class RaceWorld {
  constructor() {
    this.pads = boostPadSpots();
    this.reset(1);
  }

  reset(seed = 1) {
    this.rng = makeRng(seed);
    this.phase = 'grid'; // grid -> racing -> finished (player crossed the line)
    this.time = 0;
    this.raceTime = 0;
    this.events = [];
    this.slicks = [];
    this.rockets = [];
    this.bombs = [];
    this.particles = [];
    this.floaters = [];
    this.boxes = itemBoxSpots().map((spot) => ({ ...spot, active: true, respawn: 0, phase: this.rng() * 6.28 }));
    const slots = gridSlots();
    // Grid order: rivals fill the slots, the player takes slot 6.
    const order = [1, 2, 3, 4, 5, 0, 6, 7];
    this.karts = RACERS.map((def, id) => {
      const slot = slots[order.indexOf(id)];
      const near = nearestOnTrack(slot.x, slot.y, slot.index);
      return {
        id, def, isPlayer: id === 0,
        x: slot.x, y: slot.y, angle: slot.angle, vx: 0, vy: 0,
        steerVis: 0, wheelSpin: 0, speedFwd: 0,
        trackIndex: near.index, lateral: near.lateral, prevArc: near.arc,
        progress: -(46 + Math.floor(order.indexOf(id) / 2) * 86 + (order.indexOf(id) % 2) * 7),
        lap: 1, lapStart: 0, lastLap: null, bestLap: null,
        item: null, aiItemTimer: 0, boostTimer: 0, padCooldown: 0,
        spinTimer: 0, spinDir: 1, shield: false, invulnTimer: 0,
        drifting: false, driftCharge: 0, driftDir: 0, driftReadyFired: false,
        onRoad: true, finished: false, finishTime: null,
        aiOffset: (this.rng() - 0.5) * 90, aiPhase: this.rng() * 6.28,
        wrongWayTimer: 0, bumpCooldown: 0, hitFlash: 0,
      };
    });
    this.player = this.karts[0];
  }

  emit(type, kart, extra = {}) {
    this.events.push({ type, kart, ...extra });
  }

  drainEvents() {
    const events = this.events;
    this.events = [];
    return events;
  }

  /** Karts in race order: finishers by time, then everyone else by progress. */
  standings() {
    return [...this.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
  }

  positionOf(kart) {
    return this.standings().indexOf(kart) + 1;
  }

  startRacing() {
    if (this.phase === 'grid') {
      this.phase = 'racing';
      this.raceTime = 0;
      for (const kart of this.karts) kart.lapStart = 0;
    }
  }

  // ---- items -------------------------------------------------------------

  /** Comeback-weighted item roll: leaders defend, trailers get the fireworks. */
  rollItem(kart) {
    const position = this.positionOf(kart); // 1..8
    const table = position <= 2
      ? [['slick', 34], ['shield', 30], ['chili', 26], ['petasan', 10]]
      : position <= 5
        ? [['chili', 30], ['rocket', 26], ['slick', 18], ['shield', 16], ['petasan', 10]]
        : [['rocket', 34], ['chili', 30], ['petasan', 20], ['shield', 16]];
    let roll = this.rng() * 100;
    for (const [key, weight] of table) {
      roll -= weight;
      if (roll <= 0) return key;
    }
    return 'chili';
  }

  useItem(kart) {
    if (!kart.item || kart.spinTimer > 0 || kart.finished) return;
    const item = kart.item;
    kart.item = null;
    const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
    if (item === 'chili') {
      kart.boostTimer = Math.max(kart.boostTimer, 2.1);
      this.emit('boost', kart);
    } else if (item === 'shield') {
      kart.shield = true;
      this.emit('shieldUp', kart);
    } else if (item === 'slick') {
      this.slicks.push({ x: kart.x - fx * 52, y: kart.y - fy * 52, owner: kart, age: 0, r: 30 });
      this.emit('drop', kart);
    } else if (item === 'rocket') {
      let target = null, bestGap = 950;
      for (const other of this.karts) {
        const gap = other.progress - kart.progress;
        if (other !== kart && !other.finished && gap > 10 && gap < bestGap) { bestGap = gap; target = other; }
      }
      this.rockets.push({
        x: kart.x + fx * 44, y: kart.y + fy * 44,
        angle: kart.angle, speed: 640, owner: kart, target, life: 4.5,
      });
      this.emit('launch', kart);
    } else if (item === 'petasan') {
      this.bombs.push({
        x: kart.x, y: kart.y, sx: kart.x, sy: kart.y,
        tx: kart.x + fx * 310, ty: kart.y + fy * 310,
        t: 0, fuse: 0.78, owner: kart,
      });
      this.emit('launch', kart);
    }
  }

  /** One hit = one spin, unless a kerupuk shield eats it. */
  applyHit(kart, source) {
    if (kart.finished || kart.invulnTimer > 0 || kart.spinTimer > 0) return false;
    if (kart.shield) {
      kart.shield = false;
      kart.invulnTimer = 1.2;
      this.burst(kart.x, kart.y, '#ffd166', 22, 240);
      this.emit('shieldBreak', kart, { source });
      return true;
    }
    kart.spinTimer = 1.15;
    kart.spinDir = (kart.id % 2 === 0) ? 1 : -1;
    kart.boostTimer = 0;
    kart.drifting = false;
    kart.driftCharge = 0;
    kart.hitFlash = 0.35;
    this.burst(kart.x, kart.y, '#ff8a2a', 26, 300);
    this.emit('spinHit', kart, { source });
    return true;
  }

  // ---- particles ---------------------------------------------------------

  burst(x, y, color, count, speed, life = 0.7, size = 4) {
    for (let i = 0; i < count && this.particles.length < 1000; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const v = speed * (0.3 + this.rng() * 0.7);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: life * (0.5 + this.rng() * 0.8), maxLife: life,
        color, size: size * (0.6 + this.rng() * 0.9), gravity: 0,
      });
    }
  }

  confetti(x, y, count = 90) {
    const colors = ['#ffcf3f', '#e63946', '#2a9d8f', '#3a86ff', '#ef6aa5', '#fff3d6'];
    for (let i = 0; i < count; i += 1) {
      const a = -Math.PI / 2 + (this.rng() - 0.5) * 1.9;
      const v = 260 + this.rng() * 380;
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 1.6 + this.rng(), maxLife: 2.4,
        color: colors[Math.floor(this.rng() * colors.length)],
        size: 4 + this.rng() * 4, gravity: 420,
      });
    }
  }

  floater(x, y, text, color) {
    this.floaters.push({ x, y, text, color, life: 1.5 });
  }

  // ---- AI ----------------------------------------------------------------

  aiControl(kart, dt) {
    const speed = Math.max(0, kart.speedFwd);
    // Aim at a point up the racing line; wander the offset slowly, dodge slicks,
    // and swerve for an item box when empty-handed.
    let offset = kart.aiOffset + Math.sin(this.time * 0.35 + kart.aiPhase) * 34;
    for (const slick of this.slicks) {
      const dx = slick.x - kart.x, dy = slick.y - kart.y;
      const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
      if (ahead > 30 && ahead < 190 && Math.abs(dx * -Math.sin(kart.angle) + dy * Math.cos(kart.angle)) < 70) {
        offset += (kart.lateral > 0 ? 62 : -62);
      }
    }
    if (!kart.item) {
      for (const box of this.boxes) {
        if (!box.active) continue;
        const dx = box.x - kart.x, dy = box.y - kart.y;
        const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
        if (ahead > 60 && ahead < 340) {
          const near = nearestOnTrack(box.x, box.y, kart.trackIndex);
          offset = clamp(near.lateral, -78, 78);
          break;
        }
      }
    }
    const lookahead = 13 + speed * 0.042;
    const target = trackPoint(kart.trackIndex + lookahead, clamp(offset, -82, 82));
    const wanted = Math.atan2(target.y - kart.y, target.x - kart.x);
    const steer = clamp(angleDelta(kart.angle, wanted) * 2.4, -1, 1);

    // Pace: personal top speed, braking for curvature, gentle rubber-banding so
    // the pack stays a race instead of a parade.
    const curveAhead = trackPoint(kart.trackIndex + 30, 0).curve;
    let top = kart.def.pace * (1 - clamp(curveAhead * 0.55, 0, 0.42));
    const gapToPlayer = kart.progress - this.player.progress;
    if (!kart.finished && this.phase === 'racing') {
      top *= clamp(1 - gapToPlayer / 9000, 0.94, 1.07);
    }
    const throttle = speed < top ? 1 : 0;
    const brake = speed > top + 55 ? 1 : 0;
    const drift = Math.abs(steer) > 0.82 && speed > 315;

    if (kart.item && this.phase === 'racing' && !kart.finished) {
      kart.aiItemTimer -= dt;
      if (kart.aiItemTimer <= 0) {
        const ahead = this.karts.some((o) => o !== kart && o.progress > kart.progress && o.progress - kart.progress < 800);
        const item = kart.item;
        const useNow =
          item === 'shield' || item === 'slick' ||
          (item === 'chili' && curveAhead < 0.35) ||
          (item === 'rocket' && ahead) ||
          (item === 'petasan' && ahead);
        if (useNow) this.useItem(kart);
        else kart.aiItemTimer = 0.6;
      }
    }
    return { throttle, brake, steer, drift };
  }

  // ---- simulation --------------------------------------------------------

  step(dt, playerControl) {
    this.time += dt;
    if (this.phase === 'racing') this.raceTime += dt;

    for (const kart of this.karts) {
      const control = kart.isPlayer
        ? playerControl
        : this.aiControl(kart, dt);
      if (kart.isPlayer && playerControl.useItem && this.phase === 'racing') this.useItem(kart);
      this.stepKart(kart, control, dt);
    }
    this.collideKarts(dt);
    this.stepPickups(dt);
    this.stepProjectiles(dt);

    for (const particle of this.particles) {
      particle.life -= dt;
      particle.vy += (particle.gravity || 0) * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= Math.exp(-1.6 * dt);
      particle.vy *= Math.exp(-1.6 * dt);
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const floater of this.floaters) {
      floater.life -= dt;
      floater.y -= 42 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  stepKart(kart, control, dt) {
    kart.boostTimer = Math.max(0, kart.boostTimer - dt);
    kart.padCooldown = Math.max(0, kart.padCooldown - dt);
    kart.invulnTimer = Math.max(0, kart.invulnTimer - dt);
    kart.bumpCooldown = Math.max(0, kart.bumpCooldown - dt);
    kart.hitFlash = Math.max(0, kart.hitFlash - dt);

    const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
    let fwd = kart.vx * fx + kart.vy * fy;
    let lat = kart.vx * -fy + kart.vy * fx;
    kart.speedFwd = fwd;

    const locked = this.phase === 'grid';
    if (kart.spinTimer > 0) {
      kart.spinTimer -= dt;
      kart.angle += kart.spinDir * 8.5 * dt * clamp(kart.spinTimer, 0, 1);
      kart.vx *= Math.exp(-2.4 * dt);
      kart.vy *= Math.exp(-2.4 * dt);
    } else if (!locked) {
      const steer = clamp(control.steer || 0, -1, 1);
      kart.steerVis = lerp(kart.steerVis, steer, 1 - Math.exp(-10 * dt));
      const authority = clamp(Math.abs(fwd) / 150, 0, 1) / (1 + Math.abs(fwd) / 1100);
      const wantDrift = control.drift && Math.abs(steer) > 0.12 && fwd > 225;
      if (wantDrift) {
        if (!kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(steer); kart.driftCharge = 0; kart.driftReadyFired = false; }
        kart.driftCharge += dt;
        if (kart.driftCharge > 0.7 && !kart.driftReadyFired) {
          kart.driftReadyFired = true;
          if (kart.isPlayer) this.emit('driftReady', kart);
        }
        kart.angle += steer * KART.driftTurnRate * authority * dt;
        if (this.rng() < 0.85) {
          const color = kart.driftCharge > 1.25 ? '#ff8a2a' : kart.driftCharge > 0.7 ? '#3a86ff' : '#ffe8b3';
          this.particles.push({
            x: kart.x - fx * 24 + (this.rng() - 0.5) * 22, y: kart.y - fy * 24 + (this.rng() - 0.5) * 22,
            vx: -kart.vx * 0.12 + (this.rng() - 0.5) * 60, vy: -kart.vy * 0.12 + (this.rng() - 0.5) * 60,
            life: 0.4, maxLife: 0.4, color, size: 3.5, gravity: 0,
          });
        }
      } else {
        if (kart.drifting && kart.driftCharge > 0.7) {
          kart.boostTimer = Math.max(kart.boostTimer, 0.55 + Math.min(kart.driftCharge, 1.8) * 0.45);
          if (kart.isPlayer) this.emit('driftBoost', kart);
        }
        kart.drifting = false;
        kart.driftCharge = 0;
        kart.angle += steer * KART.turnRate * authority * dt * (fwd < -5 ? -1 : 1);
      }

      const boosting = kart.boostTimer > 0;
      let top = boosting ? KART.boostTopSpeed : kart.def.pace;
      if (!kart.onRoad) top = Math.min(top, boosting ? 320 : KART.offroadTopSpeed);
      if (control.throttle && fwd < top) {
        const accel = KART.acceleration * (boosting ? 1.7 : 1) * (kart.onRoad ? 1 : 0.55);
        kart.vx += Math.cos(kart.angle) * accel * dt;
        kart.vy += Math.sin(kart.angle) * accel * dt;
      }
      if (control.brake) {
        if (fwd > 25) {
          kart.vx -= fx * KART.brakeDeceleration * dt;
          kart.vy -= fy * KART.brakeDeceleration * dt;
        } else if (fwd > -KART.reverseTopSpeed) {
          kart.vx -= fx * 190 * dt;
          kart.vy -= fy * 190 * dt;
        }
      }
      // Grip: kill sideways velocity fast, slowly while drifting — that slide is the game.
      const grip = kart.drifting ? KART.driftGrip : KART.grip;
      lat *= Math.exp(-grip * dt);
      fwd = kart.vx * fx + kart.vy * fy;
      kart.vx = fx * fwd + -fy * lat;
      kart.vy = fy * fwd + fx * lat;
      kart.vx *= Math.exp(-0.22 * dt);
      kart.vy *= Math.exp(-0.22 * dt);

      if (boosting && this.rng() < 0.9) {
        this.particles.push({
          x: kart.x - Math.cos(kart.angle) * 34, y: kart.y - Math.sin(kart.angle) * 34,
          vx: -Math.cos(kart.angle) * 190 + (this.rng() - 0.5) * 70,
          vy: -Math.sin(kart.angle) * 190 + (this.rng() - 0.5) * 70,
          life: 0.32, maxLife: 0.32, color: this.rng() < 0.5 ? '#ff8a2a' : '#ffcf3f', size: 6, gravity: 0,
        });
      }
      if (!kart.onRoad && Math.abs(fwd) > 120 && this.rng() < 0.6) {
        this.particles.push({
          x: kart.x - fx * 20 + (this.rng() - 0.5) * 30, y: kart.y - fy * 20 + (this.rng() - 0.5) * 30,
          vx: (this.rng() - 0.5) * 50, vy: (this.rng() - 0.5) * 50,
          life: 0.8, maxLife: 0.8, color: 'rgba(196,154,108,0.8)', size: 7, gravity: 0,
        });
      }
    }

    kart.x = clamp(kart.x + kart.vx * dt, 40, WORLD.width - 40);
    kart.y = clamp(kart.y + kart.vy * dt, 40, WORLD.height - 40);
    kart.wheelSpin += (kart.vx * Math.cos(kart.angle) + kart.vy * Math.sin(kart.angle)) * dt / 11;

    // Lap progress from unwrapped arc length; the clamp stops infield cuts
    // from farming progress faster than a kart can physically travel.
    const near = nearestOnTrack(kart.x, kart.y, kart.trackIndex);
    kart.trackIndex = near.index;
    kart.lateral = near.lateral;
    kart.onRoad = isOnRoad(kart.x, kart.y, near);
    let delta = near.arc - kart.prevArc;
    if (delta > TRACK.length / 2) delta -= TRACK.length;
    if (delta < -TRACK.length / 2) delta += TRACK.length;
    kart.prevArc = near.arc;
    if (this.phase !== 'grid') kart.progress += clamp(delta, -14, 26);

    const tangentSpeed = kart.vx * Math.cos(nearAngle(near)) + kart.vy * Math.sin(nearAngle(near));
    kart.wrongWayTimer = (this.phase === 'racing' && tangentSpeed < -45 && !kart.finished)
      ? kart.wrongWayTimer + dt : 0;

    if (!kart.finished && this.phase === 'racing') {
      const lapNow = Math.floor(kart.progress / TRACK.length) + 1;
      if (lapNow > kart.lap && kart.lap <= TOTAL_LAPS) {
        const lapTime = this.raceTime - kart.lapStart;
        kart.lastLap = lapTime;
        if (kart.bestLap === null || lapTime < kart.bestLap) kart.bestLap = lapTime;
        kart.lapStart = this.raceTime;
        kart.lap = lapNow;
        if (kart.isPlayer && lapNow <= TOTAL_LAPS) this.emit('lap', kart, { lap: lapNow, lapTime });
      }
      if (kart.progress >= TOTAL_LAPS * TRACK.length) {
        kart.finished = true;
        kart.finishTime = this.raceTime;
        kart.lap = TOTAL_LAPS;
        this.confetti(kart.x, kart.y, kart.isPlayer ? 130 : 50);
        this.emit('finish', kart, { position: this.positionOf(kart) });
        if (kart.isPlayer) this.phase = 'finished';
      }
    }
  }

  collideKarts(dt) {
    for (let i = 0; i < this.karts.length; i += 1) {
      for (let j = i + 1; j < this.karts.length; j += 1) {
        const a = this.karts[i], b = this.karts[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = KART.radius * 2 - 4;
        if (dist > 0.01 && dist < minDist) {
          const nx = dx / dist, ny = dy / dist;
          const push = (minDist - dist) / 2;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
          const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (rel < 0) {
            const impulse = -rel * 0.72;
            a.vx -= nx * impulse; a.vy -= ny * impulse;
            b.vx += nx * impulse; b.vy += ny * impulse;
            if ((a.isPlayer || b.isPlayer) && rel < -70 && this.player.bumpCooldown <= 0) {
              this.player.bumpCooldown = 0.4;
              this.emit('bump', this.player);
            }
          }
        }
      }
    }
  }

  stepPickups(dt) {
    for (const box of this.boxes) {
      if (!box.active) {
        box.respawn -= dt;
        if (box.respawn <= 0) box.active = true;
        continue;
      }
      if (this.phase !== 'racing') continue;
      for (const kart of this.karts) {
        if (kart.item || kart.finished) continue;
        if (Math.hypot(kart.x - box.x, kart.y - box.y) < 42) {
          kart.item = this.rollItem(kart);
          kart.aiItemTimer = 0.9 + this.rng() * 2.6 / kart.def.aggression;
          box.active = false;
          box.respawn = 6;
          this.burst(box.x, box.y, '#ffd98a', 16, 190, 0.55, 4);
          this.emit('pickup', kart, { item: kart.item });
          break;
        }
      }
    }
    if (this.phase === 'grid') return;
    for (const kart of this.karts) {
      if (kart.padCooldown > 0 || kart.spinTimer > 0) continue;
      for (const pad of this.pads) {
        if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 46) {
          kart.boostTimer = Math.max(kart.boostTimer, 0.95);
          kart.padCooldown = 2.5;
          if (kart.isPlayer) this.emit('padBoost', kart);
          break;
        }
      }
    }
  }

  stepProjectiles(dt) {
    for (const rocket of this.rockets) {
      rocket.life -= dt;
      if (rocket.target && !rocket.target.finished) {
        const lead = 0.32;
        const tx = rocket.target.x + rocket.target.vx * lead;
        const ty = rocket.target.y + rocket.target.vy * lead;
        const wanted = Math.atan2(ty - rocket.y, tx - rocket.x);
        rocket.angle += clamp(angleDelta(rocket.angle, wanted), -3.4 * dt, 3.4 * dt);
      }
      rocket.x += Math.cos(rocket.angle) * rocket.speed * dt;
      rocket.y += Math.sin(rocket.angle) * rocket.speed * dt;
      this.particles.push({
        x: rocket.x, y: rocket.y, vx: (this.rng() - 0.5) * 40, vy: (this.rng() - 0.5) * 40,
        life: 0.45, maxLife: 0.45, color: this.rng() < 0.5 ? '#ffb45e' : '#c9c4e8', size: 5, gravity: 0,
      });
      for (const kart of this.karts) {
        if (kart === rocket.owner || kart.finished) continue;
        if (Math.hypot(kart.x - rocket.x, kart.y - rocket.y) < 36) {
          if (this.applyHit(kart, rocket.owner)) this.emit('rocketHit', rocket.owner, { victim: kart });
          rocket.life = 0;
          break;
        }
      }
      if (rocket.x < 0 || rocket.y < 0 || rocket.x > WORLD.width || rocket.y > WORLD.height) rocket.life = 0;
    }
    this.rockets = this.rockets.filter((r) => r.life > 0);

    for (const bomb of this.bombs) {
      bomb.t += dt;
      const f = clamp(bomb.t / bomb.fuse, 0, 1);
      bomb.x = lerp(bomb.sx, bomb.tx, f);
      bomb.y = lerp(bomb.sy, bomb.ty, f);
      bomb.height = Math.sin(f * Math.PI) * 90;
      if (f >= 1) {
        this.burst(bomb.x, bomb.y, '#b388ff', 40, 380, 0.8, 5);
        this.burst(bomb.x, bomb.y, '#ffcf3f', 26, 260, 0.7, 4);
        this.emit('explosion', bomb.owner, { x: bomb.x, y: bomb.y });
        for (const kart of this.karts) {
          if (kart !== bomb.owner && Math.hypot(kart.x - bomb.x, kart.y - bomb.y) < 125) {
            this.applyHit(kart, bomb.owner);
          }
        }
        bomb.done = true;
      }
    }
    this.bombs = this.bombs.filter((b) => !b.done);

    for (const slick of this.slicks) {
      slick.age += dt;
      for (const kart of this.karts) {
        if (kart.finished || kart.spinTimer > 0) continue;
        if (kart === slick.owner && slick.age < 2.5) continue;
        if (Math.hypot(kart.x - slick.x, kart.y - slick.y) < 34 && Math.abs(kart.speedFwd) > 60) {
          if (this.applyHit(kart, slick.owner)) {
            this.emit('slickHit', slick.owner, { victim: kart });
            slick.age = 999; // one puddle, one spin
          }
          break;
        }
      }
    }
    this.slicks = this.slicks.filter((s) => s.age < 28);
  }
}

function nearAngle(near) {
  return TRACK.points[near.index].angle;
}
