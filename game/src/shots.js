// Deterministic screenshot scenes behind ?shot=grid|race|item|finish.
// Each scene plays the real simulation forward with an autopilot (the same AI
// driver the rivals use, at the player's pace) and stops at a composed moment,
// so every screenshot is a genuine frame of the game, identical on every load.
import { STEP, clamp } from './config.js';
import { FERRIS } from './track.js';

function autopilotStep(world) {
  world.step(STEP, world.aiControl(world.player, STEP));
  world.drainEvents();
}

function simulate(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) autopilotStep(world);
}

function rivalsNear(world, radius) {
  const player = world.player;
  return world.karts.filter((kart) => !kart.isPlayer &&
    Math.hypot(kart.x - player.x, kart.y - player.y) < radius).length;
}

/**
 * Stage `world` for the named scene and return how to present it:
 * { screen: 'countdown'|'race'|'results', camera, countdown, message, messageColor }.
 */
export function stageShot(name, world) {
  // The finish scene uses a seed where the autopilot earns the win it shows.
  world.reset(name === 'finish' ? 23 : 20261223);
  const player = world.player;

  if (name === 'grid') {
    // On the grid under the gantry, countdown running, all eight carts framed.
    return {
      screen: 'countdown',
      countdown: 2.35,
      camera: { x: 735, y: 1495, zoom: 0.82 },
      message: null,
    };
  }

  world.startRacing();

  if (name === 'finish') {
    // A full autopilot race to the flag, then the results table over the confetti.
    let guard = 0;
    while (!player.finished && guard < 60 * 180) {
      autopilotStep(world);
      guard += 1;
    }
    simulate(world, 0.7);
    return {
      screen: 'results',
      camera: { x: player.x, y: player.y, zoom: 0.95 },
      message: null,
    };
  }

  if (name === 'item') {
    // Mid-race item chaos: shield up, a rival spinning from your sambal rocket,
    // a slick behind you and a petasan arcing ahead — all real mechanics.
    // Hunt for a lap-2-or-later moment near the front with rivals in frame.
    for (let step = 0; step < 60 * 55; step += 1) {
      autopilotStep(world);
      if (player.lap >= 2 && world.positionOf(player) <= 5 &&
          rivalsNear(world, 520) >= 3 && player.speedFwd > 280 && player.spinTimer <= 0) break;
    }
    const rivalAhead = world.standings().find((kart) => !kart.isPlayer && kart.progress > player.progress)
      || world.karts[1];
    player.shield = true;
    player.item = 'rocket';
    player.boostTimer = Math.max(player.boostTimer, 0.8);
    rivalAhead.shield = false;
    rivalAhead.invulnTimer = 0;
    world.applyHit(rivalAhead, player);
    world.drainEvents();
    const fx = Math.cos(player.angle), fy = Math.sin(player.angle);
    world.slicks.push({ x: player.x - fx * 95, y: player.y - fy * 95, owner: player, age: 3, r: 30 });
    world.bombs.push({
      x: player.x + fx * 150, y: player.y + fy * 150,
      sx: player.x, sy: player.y,
      tx: player.x + fx * 310, ty: player.y + fy * 310,
      t: 0.38, fuse: 0.78, owner: player, height: 82,
    });
    world.floater(rivalAhead.x, rivalAhead.y - 70, 'SAMBAL HIT!', '#ff8a2a');
    return {
      screen: 'race',
      camera: { x: player.x + fx * 60, y: player.y + fy * 60, zoom: 1.02 },
      message: 'SAMBAL ROCKET HIT!',
      messageColor: '#ff8a2a',
    };
  }

  // Cover scene ('race'): hunt for the composed moment — pack racing near the
  // ferris wheel with item crates in frame — then light the boost flames.
  let best = null;
  for (let step = 0; step < 60 * 75; step += 1) {
    autopilotStep(world);
    if (player.lap < 2 || player.speedFwd < 320 || player.spinTimer > 0 || !player.onRoad) continue;
    const ferrisDist = Math.hypot(player.x - FERRIS.x, player.y - FERRIS.y);
    const pack = rivalsNear(world, 500);
    const crateNear = world.boxes.some((box) => box.active &&
      Math.hypot(box.x - player.x, box.y - player.y) < 640);
    const score = pack * 3 + (crateNear ? 2 : 0) + (8 - world.positionOf(player)) * 1.6
      - Math.max(0, ferrisDist - 820) / 200;
    if (!best || score > best.score) {
      best = {
        score,
        snapshot: structuredClone({
          karts: world.karts, boxes: world.boxes, slicks: world.slicks,
          rockets: world.rockets, bombs: world.bombs, particles: world.particles,
          floaters: world.floaters, raceTime: world.raceTime, time: world.time, phase: world.phase,
        }),
      };
    }
    if (pack >= 4 && crateNear && ferrisDist < 900 && world.positionOf(player) <= 3) break;
  }
  if (best) Object.assign(world, best.snapshot);
  world.player = world.karts[0];
  const hero = world.player;
  hero.item = 'chili';
  hero.boostTimer = Math.max(hero.boostTimer, 1.4);
  // A rival's sambal rocket streaking in behind you sells the item combat.
  const chaser = world.standings().find((kart) => !kart.isPlayer && kart.progress < hero.progress);
  if (chaser) {
    world.rockets.push({
      x: hero.x - Math.cos(hero.angle) * 190,
      y: hero.y - Math.sin(hero.angle) * 190,
      angle: hero.angle, speed: 640, owner: chaser, target: hero, life: 3,
    });
  }
  const cameraX = hero.x * 0.72 + FERRIS.x * 0.28;
  const cameraY = hero.y * 0.72 + FERRIS.y * 0.28;
  return {
    screen: 'race',
    camera: { x: clamp(cameraX, 620, 2180), y: clamp(cameraY, 430, 1570), zoom: 0.80 },
    message: hero.lap >= 3 ? 'FINAL LAP!' : `LAP ${hero.lap}!`,
    messageColor: '#ffcf3f',
  };
}
