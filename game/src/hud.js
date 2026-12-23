// Heads-up display and full screens: position/lap/time, item slot, standings,
// minimap, countdown, title screen and the results table. Big, high-contrast
// type so the race state reads at a glance — including in a small screenshot.
import { VIEW, WORLD, PALETTE, FONT, TITLE_FONT, ITEMS, TOTAL_LAPS, clamp, formatTime } from './config.js';
import { TRACK } from './track.js';

function panel(ctx, x, y, w, h, r = 16) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

/** Draw one item's icon inside a box centred at (x, y) with the given size. */
export function drawItemIcon(ctx, itemKey, x, y, size) {
  const item = ITEMS[itemKey];
  ctx.save();
  ctx.translate(x, y);
  const s = size / 56;
  ctx.scale(s, s);
  if (itemKey === 'chili') {
    ctx.fillStyle = '#ff4b33';
    ctx.beginPath();
    ctx.moveTo(-6, -18);
    ctx.quadraticCurveTo(24, -6, 12, 22);
    ctx.quadraticCurveTo(4, 30, -2, 24);
    ctx.quadraticCurveTo(8, 2, -14, -8);
    ctx.quadraticCurveTo(-16, -16, -6, -18);
    ctx.fill();
    ctx.strokeStyle = '#2f7a57';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -16); ctx.quadraticCurveTo(-16, -26, -6, -28); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(4, 2, 4, 11, 0.5, 0, Math.PI * 2); ctx.fill();
  } else if (itemKey === 'rocket') {
    ctx.rotate(-0.7);
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath(); ctx.moveTo(-22, -7); ctx.lineTo(-38, 0); ctx.lineTo(-22, 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(-22, -11); ctx.lineTo(14, -11); ctx.lineTo(30, 0); ctx.lineTo(14, 11); ctx.lineTo(-22, 11);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.fillRect(-8, -11, 14, 22);
    ctx.fillStyle = '#f4842c';
    ctx.beginPath();
    ctx.moveTo(-20, -10); ctx.lineTo(-32, -22); ctx.lineTo(-10, -12);
    ctx.moveTo(-20, 10); ctx.lineTo(-32, 22); ctx.lineTo(-10, 12);
    ctx.fill();
  } else if (itemKey === 'slick') {
    ctx.fillStyle = '#8f0f2c';
    ctx.beginPath();
    ctx.ellipse(0, 6, 27, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,110,95,0.8)';
    ctx.beginPath(); ctx.ellipse(-9, 0, 12, 5, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff4b33';
    ctx.beginPath(); ctx.ellipse(10, 10, 8, 4, 0.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2f7a57'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(16, 7); ctx.quadraticCurveTo(20, 2, 24, 4); ctx.stroke();
  } else if (itemKey === 'shield') {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4b942';
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 17, Math.sin(a) * 17, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  } else if (itemKey === 'petasan') {
    ctx.fillStyle = '#c81e3a';
    ctx.beginPath();
    ctx.moveTo(-13, -16); ctx.lineTo(13, -16); ctx.lineTo(13, 24); ctx.lineTo(-13, 24);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffcf3f';
    ctx.fillRect(-13, -2, 26, 10);
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.quadraticCurveTo(10, -28, 18, -24); ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(19, -24, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a2d12';
    ctx.font = `900 13px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, 7);
  }
  ctx.restore();
  return item;
}

export function drawHud(ctx, world, ui) {
  const player = world.player;
  const position = world.positionOf(player);
  const lap = clamp(player.lap, 1, TOTAL_LAPS);

  // Top-left: position + lap, the two numbers that matter.
  panel(ctx, 22, 20, 266, 118);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 17px ${FONT}`;
  ctx.fillText('POSITION', 42, 50);
  ctx.fillStyle = position === 1 ? PALETTE.gold : PALETTE.text;
  ctx.font = `900 58px ${TITLE_FONT}`;
  ctx.fillText(ORDINALS[position - 1], 40, 108);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText('/ 8', 150, 108);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 30px ${TITLE_FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`LAP ${lap}/${TOTAL_LAPS}`, 272, 60);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText(formatTime(world.raceTime), 272, 90);
  if (player.bestLap !== null) {
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(`best ${formatTime(player.bestLap)}`, 272, 116);
  }
  ctx.textAlign = 'left';

  // Left: live standings with colour chips.
  const standings = world.standings();
  panel(ctx, 22, 152, 196, 8 * 31 + 16);
  standings.forEach((kart, i) => {
    const y = 152 + 12 + i * 31;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.22)';
      ctx.fillRect(30, y - 4, 180, 29);
    }
    ctx.fillStyle = kart.def.body;
    ctx.beginPath(); ctx.arc(48, y + 11, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,247,230,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = kart.isPlayer ? PALETTE.gold : PALETTE.text;
    ctx.font = `800 17px ${FONT}`;
    ctx.fillText(`${i + 1}  ${kart.def.name}`, 66, y + 17);
    if (kart.finished) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 13px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText('FIN', 208, y + 17);
      ctx.textAlign = 'left';
    }
  });

  // Top-right: minimap with every kart as a coloured dot.
  drawMinimap(ctx, world, VIEW.width - 252, 20, 230, 164);

  // Bottom-right: speed + drift charge.
  panel(ctx, VIEW.width - 252, VIEW.height - 118, 230, 96);
  const kmh = Math.round(Math.abs(player.speedFwd) * 0.32);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.boostTimer > 0 ? '#ff8a2a' : PALETTE.text;
  ctx.font = `900 52px ${TITLE_FONT}`;
  ctx.fillText(String(kmh), VIEW.width - 96, VIEW.height - 52);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 17px ${FONT}`;
  ctx.fillText('km/h', VIEW.width - 42, VIEW.height - 52);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(VIEW.width - 232, VIEW.height - 40, 190, 10);
  const charge = clamp(player.driftCharge / 1.4, 0, 1);
  ctx.fillStyle = player.driftCharge > 1.25 ? '#ff8a2a' : player.driftCharge > 0.7 ? '#3a86ff' : '#ffe8b3';
  ctx.fillRect(VIEW.width - 232, VIEW.height - 40, 190 * charge, 10);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(player.drifting ? 'DRIFT — release!' : 'DRIFT BOOST', VIEW.width - 232, VIEW.height - 94);

  // Bottom-left: held item slot.
  panel(ctx, 22, VIEW.height - 150, 128, 128);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('ITEM  [SPACE]', 86, VIEW.height - 126);
  if (player.item) {
    const item = drawItemIcon(ctx, player.item, 86, VIEW.height - 84, 66);
    ctx.fillStyle = item.color;
    ctx.font = `900 16px ${TITLE_FONT}`;
    ctx.fillText(item.short, 86, VIEW.height - 34);
  } else if (player.shield) {
    drawItemIcon(ctx, 'shield', 86, VIEW.height - 84, 60);
    ctx.fillStyle = '#ffd166';
    ctx.font = `900 15px ${TITLE_FONT}`;
    ctx.fillText('SHIELD UP', 86, VIEW.height - 34);
  } else {
    ctx.fillStyle = 'rgba(201,196,232,0.5)';
    ctx.font = `900 44px ${TITLE_FONT}`;
    ctx.fillText('?', 86, VIEW.height - 66);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('grab a crate', 86, VIEW.height - 34);
  }
  ctx.textAlign = 'left';

  // Centre message (lap calls, hits, item names).
  if (ui.message && ui.messageTimer > 0) {
    ctx.save();
    ctx.globalAlpha = clamp(ui.messageTimer, 0, 1);
    ctx.font = `900 46px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(16,12,44,0.9)';
    ctx.strokeText(ui.message, VIEW.width / 2, 128);
    ctx.fillStyle = ui.messageColor || PALETTE.gold;
    ctx.fillText(ui.message, VIEW.width / 2, 128);
    ctx.restore();
  }
  if (player.wrongWayTimer > 0.8 && world.phase === 'racing') {
    ctx.font = `900 40px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(16,12,44,0.9)';
    ctx.strokeText('WRONG WAY!', VIEW.width / 2, 190);
    ctx.fillStyle = '#ff4b33';
    ctx.fillText('WRONG WAY!', VIEW.width / 2, 190);
  }
  if (ui.muted) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('MUTED [M]', VIEW.width - 30, VIEW.height - 132);
  }
}

function drawMinimap(ctx, world, x, y, w, h) {
  panel(ctx, x, y, w, h);
  const scaleX = (w - 28) / WORLD.width;
  const scaleY = (h - 28) / WORLD.height;
  const scale = Math.min(scaleX, scaleY);
  const ox = x + (w - WORLD.width * scale) / 2;
  const oy = y + (h - WORLD.height * scale) / 2;
  ctx.strokeStyle = 'rgba(246,234,210,0.75)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  TRACK.points.forEach((p, i) => {
    const px = ox + p.x * scale, py = oy + p.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  // Start tick.
  const start = TRACK.points[0];
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(ox + start.x * scale - 3, oy + start.y * scale - 8, 6, 16);
  for (const kart of world.karts) {
    ctx.fillStyle = kart.def.body;
    ctx.beginPath();
    ctx.arc(ox + kart.x * scale, oy + kart.y * scale, kart.isPlayer ? 7 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = kart.isPlayer ? '#fff7e6' : 'rgba(16,12,44,0.8)';
    ctx.lineWidth = kart.isPlayer ? 2.5 : 1.5;
    ctx.stroke();
  }
}

export function drawCountdown(ctx, value) {
  ctx.save();
  ctx.textAlign = 'center';
  const label = value > 0 ? String(Math.ceil(value)) : 'GO!';
  const frac = value > 0 ? value - Math.floor(value) : 1;
  const scale = 1 + (1 - frac) * 0.35;
  ctx.translate(VIEW.width / 2, VIEW.height / 2 - 118);
  ctx.scale(scale, scale);
  ctx.font = `900 118px ${TITLE_FONT}`;
  ctx.lineWidth = 18;
  ctx.strokeStyle = 'rgba(16,12,44,0.92)';
  ctx.strokeText(label, 0, 52);
  ctx.fillStyle = value > 0 ? PALETTE.gold : '#57d977';
  ctx.fillText(label, 0, 52);
  ctx.restore();
  // Start lights.
  const lit = value > 0 ? 4 - Math.ceil(value) : 4;
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = i < lit ? (value > 0 ? '#e63946' : '#57d977') : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(VIEW.width / 2 - 66 + i * 44, VIEW.height / 2 - 236, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(16,12,44,0.8)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

export const START_BUTTON = { x: VIEW.width / 2 - 190, y: 516, w: 380, h: 76 };
export const AGAIN_BUTTON = { x: VIEW.width / 2 - 190, y: 592, w: 380, h: 68 };

function drawButton(ctx, button, label, time) {
  const pulse = 1 + Math.sin(time * 4) * 0.02;
  ctx.save();
  ctx.translate(button.x + button.w / 2, button.y + button.h / 2);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = 'rgba(5,4,20,0.45)';
  panel(ctx, -button.w / 2 + 5, -button.h / 2 + 8, button.w, button.h, 20);
  const grad = ctx.createLinearGradient(0, -button.h / 2, 0, button.h / 2);
  grad.addColorStop(0, '#ffcf3f');
  grad.addColorStop(1, '#f4842c');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-button.w / 2, -button.h / 2, button.w, button.h, 20);
  ctx.fill();
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#4a2c00';
  ctx.font = `900 32px ${TITLE_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 12);
  ctx.restore();
}

export function drawTitle(ctx, time, bestTime) {
  ctx.save();
  const shade = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  shade.addColorStop(0, 'rgba(11,9,36,0.55)');
  shade.addColorStop(0.45, 'rgba(11,9,36,0.12)');
  shade.addColorStop(1, 'rgba(11,9,36,0.72)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.textAlign = 'center';
  ctx.font = `900 30px ${TITLE_FONT}`;
  ctx.fillStyle = '#7ee0d2';
  ctx.fillText('★  PASAR MALAM  ·  NIGHT FAIR RACING  ★', VIEW.width / 2, 86);
  ctx.font = `900 104px ${TITLE_FONT}`;
  ctx.lineWidth = 16;
  ctx.strokeStyle = 'rgba(16,12,44,0.95)';
  ctx.strokeText('PAYUNG PANAS', VIEW.width / 2, 190);
  const grad = ctx.createLinearGradient(0, 110, 0, 200);
  grad.addColorStop(0, '#ffe9b0');
  grad.addColorStop(0.55, '#ffcf3f');
  grad.addColorStop(1, '#f4842c');
  ctx.fillStyle = grad;
  ctx.fillText('PAYUNG PANAS', VIEW.width / 2, 190);
  ctx.font = `900 64px ${TITLE_FONT}`;
  ctx.lineWidth = 12;
  ctx.strokeText('G R A N D   P R I X', VIEW.width / 2, 262);
  ctx.fillStyle = '#ef6aa5';
  ctx.fillText('G R A N D   P R I X', VIEW.width / 2, 262);

  ctx.font = `700 21px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('8 umbrella food-carts · 3 laps around the ferris wheel · sambal rockets & one dirt-alley shortcut', VIEW.width / 2, 312);

  // Item legend.
  const legend = ['chili', 'rocket', 'slick', 'shield', 'petasan'];
  legend.forEach((key, i) => {
    const x = VIEW.width / 2 - 360 + i * 180;
    panel(ctx, x - 78, 348, 156, 118, 16);
    drawItemIcon(ctx, key, x, 396, 62);
    ctx.fillStyle = ITEMS[key].color;
    ctx.font = `900 17px ${TITLE_FONT}`;
    ctx.fillText(ITEMS[key].short, x, 448);
  });

  drawButton(ctx, START_BUTTON, '▶  START RACE', time);
  ctx.font = `600 20px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Drive: ↑↓←→ / WASD  ·  Drift: SHIFT  ·  Item: SPACE  ·  or hold mouse to steer  ·  Pause: P  ·  Mute: M', VIEW.width / 2, 642);
  if (bestTime) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText(`Your best finish: ${formatTime(bestTime)}`, VIEW.width / 2, 676);
  }
  ctx.restore();
}

export function drawResults(ctx, world, time, bestTime, isNewBest) {
  const standings = world.standings();
  const playerPosition = world.positionOf(world.player);
  ctx.save();
  ctx.fillStyle = 'rgba(11,9,36,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = `900 74px ${TITLE_FONT}`;
  ctx.lineWidth = 13;
  ctx.strokeStyle = 'rgba(16,12,44,0.95)';
  const headline = playerPosition === 1 ? '★ YOU WIN! ★' : `FINISHED ${ORDINALS[playerPosition - 1].toUpperCase()}`;
  ctx.strokeText(headline, VIEW.width / 2, 104);
  ctx.fillStyle = playerPosition === 1 ? PALETTE.gold : PALETTE.text;
  ctx.fillText(headline, VIEW.width / 2, 104);
  ctx.font = `700 23px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(
    `Your time ${formatTime(world.player.finishTime)} · best lap ${formatTime(world.player.bestLap)}` +
    (isNewBest ? ' · ★ NEW BEST!' : bestTime ? ` · best finish ${formatTime(bestTime)}` : ''),
    VIEW.width / 2, 142);

  panel(ctx, VIEW.width / 2 - 330, 166, 660, 8 * 46 + 24, 20);
  standings.forEach((kart, i) => {
    const y = 166 + 16 + i * 46;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.22)';
      ctx.fillRect(VIEW.width / 2 - 314, y - 6, 628, 42);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = i === 0 ? PALETTE.gold : PALETTE.text;
    ctx.font = `900 27px ${TITLE_FONT}`;
    ctx.fillText(String(i + 1), VIEW.width / 2 - 288, y + 28);
    ctx.fillStyle = kart.def.body;
    ctx.beginPath(); ctx.arc(VIEW.width / 2 - 232, y + 18, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,247,230,0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = kart.isPlayer ? PALETTE.gold : PALETTE.text;
    ctx.font = `800 25px ${FONT}`;
    ctx.fillText(kart.isPlayer ? `${kart.def.name} (you)` : kart.def.name, VIEW.width / 2 - 202, y + 27);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText(kart.def.food, VIEW.width / 2 + 60, y + 27);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 23px ${FONT}`;
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : `lap ${clamp(kart.lap, 1, TOTAL_LAPS)}`, VIEW.width / 2 + 288, y + 27);
  });
  drawButton(ctx, AGAIN_BUTTON, '↻  RACE AGAIN', time);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(11,9,36,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = `900 64px ${TITLE_FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.font = `600 22px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('P / Esc to resume · R to restart · M to mute', VIEW.width / 2, VIEW.height / 2 + 36);
  ctx.restore();
}
