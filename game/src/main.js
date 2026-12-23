// Payung Panas GP — game loop and screen flow.
// Title (over the starting grid) -> countdown -> 3-lap race against seven AI
// food-carts -> results. Fixed-step simulation, smoothed chase camera, and
// ?shot=grid|race|item|finish stages deterministic screenshot scenes.
import { VIEW, STEP, BEST_KEY, ITEMS, clamp, angleDelta } from './config.js';
import { RaceWorld } from './world.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { FairAudio } from './audio.js';
import { drawHud, drawCountdown, drawTitle, drawResults, drawPaused, START_BUTTON, AGAIN_BUTTON } from './hud.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const world = new RaceWorld();
const renderer = new Renderer();
const input = new Input(canvas);
const audio = new FairAudio();

const ui = { message: null, messageColor: '#ffcf3f', messageTimer: 0, muted: false };
let screen = 'title'; // title | countdown | race | results
let paused = false;
let countdown = 0;
let lastCountdownBeep = 99;
let finishDelay = 0;
let titleTime = 0;
let bestTime = null;
let isNewBest = false;
try {
  const stored = Number(localStorage.getItem(BEST_KEY));
  if (stored > 0) bestTime = stored;
} catch { /* private mode: no best time, no problem */ }

const camera = { x: 585, y: 1515, zoom: 0.86 };

function showMessage(text, color = '#ffcf3f', seconds = 2.1) {
  ui.message = text;
  ui.messageColor = color;
  ui.messageTimer = seconds;
}

function startCountdown() {
  world.reset((Date.now() % 2147483647) || 1);
  screen = 'countdown';
  countdown = 3.4;
  lastCountdownBeep = 99;
  finishDelay = 0;
  isNewBest = false;
  paused = false;
  camera.x = world.player.x;
  camera.y = world.player.y;
  camera.zoom = 0.94;
  statusLine.textContent = 'Race starting. Three laps, eight carts. Good luck!';
}

function playerControl() {
  const control = {
    throttle: input.throttle,
    brake: input.brake,
    steer: input.steer,
    drift: input.drifting,
    useItem: input.useItem,
  };
  // Hold the mouse: steer toward the pointer with the throttle open.
  if (input.mouse.down && screen === 'race') {
    const px = (world.player.x - camera.x) * camera.zoom + VIEW.width / 2;
    const py = (world.player.y - camera.y) * camera.zoom + VIEW.height / 2;
    const dx = input.mouse.x - px;
    const dy = input.mouse.y - py;
    if (Math.hypot(dx, dy) > 46) {
      const desired = Math.atan2(dy, dx);
      control.steer = clamp(angleDelta(world.player.angle, desired) * 2.3, -1, 1);
      control.throttle = 1;
      control.brake = 0;
    }
  }
  return control;
}

function handleEvents() {
  for (const event of world.drainEvents()) {
    const kart = event.kart;
    const nearPlayer = Math.hypot(kart.x - world.player.x, kart.y - world.player.y) < 760;
    switch (event.type) {
      case 'pickup':
        if (kart.isPlayer) {
          audio.pickup();
          world.floater(kart.x, kart.y - 66, ITEMS[event.item].name, ITEMS[event.item].color);
        }
        break;
      case 'boost': if (kart.isPlayer) audio.boost(); break;
      case 'padBoost': audio.boost(); break;
      case 'driftBoost': audio.boost(); break;
      case 'driftReady':
        audio.driftReady();
        world.floater(kart.x, kart.y - 66, 'BOOST READY!', '#3a86ff');
        break;
      case 'launch': if (nearPlayer) audio.launch(); break;
      case 'drop': if (kart.isPlayer) audio.drop(); break;
      case 'shieldUp': if (kart.isPlayer) audio.shieldUp(); break;
      case 'shieldBreak':
        if (kart.isPlayer) { audio.shieldBreak(); showMessage('KERUPUK SAVED YOU!', '#ffd166'); }
        else if (event.source?.isPlayer) showMessage(`SHIELD BROKEN: ${kart.def.name}`, '#ffd166');
        break;
      case 'spinHit':
        if (kart.isPlayer) { audio.spinHit(); showMessage('SPUN OUT!', '#ff4b33'); }
        else if (nearPlayer) audio.spinHit();
        break;
      case 'rocketHit':
      case 'slickHit':
        if (kart.isPlayer) {
          showMessage(`YOU SPUN ${event.victim.def.name}!`, '#ff8a2a');
          world.floater(event.victim.x, event.victim.y - 70, 'SPUN!', '#ff8a2a');
        }
        break;
      case 'explosion': if (nearPlayer) audio.explosion(); break;
      case 'bump': audio.bump(); break;
      case 'lap':
        audio.lapBell(event.lap === 3);
        showMessage(event.lap === 3 ? 'FINAL LAP!' : `LAP ${event.lap}!`);
        statusLine.textContent = `Lap ${event.lap} of 3, position ${world.positionOf(world.player)} of 8.`;
        break;
      case 'finish':
        if (kart.isPlayer) {
          audio.finishFanfare();
          finishDelay = 1.5;
          if (bestTime === null || kart.finishTime < bestTime) {
            bestTime = kart.finishTime;
            isNewBest = true;
            try { localStorage.setItem(BEST_KEY, String(bestTime)); } catch { /* ignore */ }
          }
          showMessage(event.position === 1 ? 'YOU WIN!' : `FINISHED ${event.position} OF 8`, '#ffcf3f', 2.6);
          statusLine.textContent = `Finished position ${event.position} of 8.`;
        } else {
          world.floater(kart.x, kart.y - 70, `${kart.def.name} FINISHED`, '#c9c4e8');
        }
        break;
      default: break;
    }
  }
}

function updateCamera(dt) {
  const player = world.player;
  const lookX = player.x + Math.cos(player.angle) * clamp(player.speedFwd, 0, 500) * 0.24;
  const lookY = player.y + Math.sin(player.angle) * clamp(player.speedFwd, 0, 500) * 0.24;
  const ease = 1 - Math.exp(-4.2 * dt);
  camera.x += (clamp(lookX, 560, 2240) - camera.x) * ease;
  camera.y += (clamp(lookY, 380, 1620) - camera.y) * ease;
  const targetZoom = player.boostTimer > 0 ? 0.88 : 0.96;
  camera.zoom += (targetZoom - camera.zoom) * (1 - Math.exp(-2.4 * dt));
}

function clickedButton(button) {
  return input.mouse.clicked &&
    input.mouse.x >= button.x && input.mouse.x <= button.x + button.w &&
    input.mouse.y >= button.y && input.mouse.y <= button.y + button.h;
}

// Screenshot staging: freeze the composed frame (still a real render).
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) {
  const staged = stageShot(shotName, world);
  camera.x = staged.camera.x;
  camera.y = staged.camera.y;
  camera.zoom = staged.camera.zoom;
  if (staged.message) showMessage(staged.message, staged.messageColor, 99);
  const drawShot = () => {
    renderer.draw(ctx, world, camera, world.time);
    drawHud(ctx, world, ui);
    if (staged.screen === 'countdown') drawCountdown(ctx, staged.countdown);
    if (staged.screen === 'results') drawResults(ctx, world, world.time, bestTime, false);
  };
  drawShot();
  requestAnimationFrame(drawShot);
} else {
  let lastTimestamp = performance.now();
  let accumulator = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min((now - lastTimestamp) / 1000, 0.1);
    lastTimestamp = now;
    titleTime += dt;
    ui.messageTimer = Math.max(0, ui.messageTimer - dt);

    if (input.wasPressed('m')) ui.muted = audio.toggleMute();
    if (input.mouse.clicked || input.pressed.size > 0) audio.unlock();

    if (screen === 'title') {
      // Slow pan across the grid and gantry behind the title.
      camera.x = 760 + Math.sin(titleTime * 0.11) * 260;
      camera.y = 1480 + Math.cos(titleTime * 0.09) * 90;
      camera.zoom = 0.84;
      world.time += dt; // ferris wheel and crowd keep living
      if (clickedButton(START_BUTTON) || input.wasPressed('enter') || input.wasPressed(' ')) {
        audio.unlock();
        startCountdown();
      }
    } else if (screen === 'countdown') {
      countdown -= dt;
      const beep = Math.ceil(countdown);
      if (beep !== lastCountdownBeep && countdown > -0.4) {
        lastCountdownBeep = beep;
        audio.countdownBeep(countdown <= 0);
      }
      accumulator += dt;
      while (accumulator >= STEP) {
        world.step(STEP, { throttle: 0, brake: 0, steer: 0, drift: false, useItem: false });
        accumulator -= STEP;
      }
      world.drainEvents();
      updateCamera(dt);
      if (countdown <= 0) {
        world.startRacing();
        screen = 'race';
        showMessage('GO!', '#57d977', 1.1);
      }
    } else if (screen === 'race' || screen === 'results') {
      if (input.wasPressed('p') || input.wasPressed('escape')) paused = !paused;
      if (input.wasPressed('r')) { startCountdown(); }
      if (!paused) {
        accumulator += dt;
        let firstStep = true;
        while (accumulator >= STEP) {
          // After the flag the player's cart cruises on autopilot behind the results.
          const control = world.player.finished
            ? world.aiControl(world.player, STEP)
            : playerControl();
          if (!firstStep) control.useItem = false;
          world.step(STEP, control);
          accumulator -= STEP;
          firstStep = false;
        }
        handleEvents();
        updateCamera(dt);
        if (finishDelay > 0) {
          finishDelay -= dt;
          if (finishDelay <= 0 && screen === 'race') screen = 'results';
        }
      }
      if (screen === 'results' && (clickedButton(AGAIN_BUTTON) || input.wasPressed('enter'))) {
        audio.unlock();
        startCountdown();
      }
    }

    const racing = screen === 'race' && !paused;
    audio.updateEngine(Math.abs(world.player.speedFwd) / 440, racing, dt);

    renderer.draw(ctx, world, camera, world.time);
    if (screen === 'title') {
      drawTitle(ctx, titleTime, bestTime);
    } else {
      drawHud(ctx, world, ui);
      if (screen === 'countdown') drawCountdown(ctx, countdown);
      if (screen === 'results') drawResults(ctx, world, world.time, bestTime, isNewBest);
      if (paused) drawPaused(ctx);
    }
    input.endFrame();
  }
  requestAnimationFrame(frame);
}
