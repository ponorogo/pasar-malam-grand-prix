// Canvas renderer. The fairground (ground, asphalt, kerbs, tents, parked carts,
// trees, string lights) is pre-rendered once to an offscreen canvas; each frame
// draws the visible slice plus the living parts: ferris wheel, crowd, item
// crates, slicks, rockets, particles and the eight umbrella food-cart karts.
// Every pixel is procedural — no image files, no network.
import { VIEW, WORLD, PALETTE, FONT, TITLE_FONT, clamp, makeRng } from './config.js';
import { TRACK, TRACK_HALF_WIDTH, SHORTCUT, FERRIS, buildDecor, trackPoint } from './track.js';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor() {
    this.decor = buildDecor();
    this.staticLayer = document.createElement('canvas');
    this.staticLayer.width = WORLD.width;
    this.staticLayer.height = WORLD.height;
    this.paintStatic(this.staticLayer.getContext('2d'));
  }

  // ---- static fairground -------------------------------------------------

  paintStatic(ctx) {
    const rng = makeRng(987654);
    const ground = ctx.createRadialGradient(FERRIS.x, FERRIS.y, 200, FERRIS.x, FERRIS.y, 1900);
    ground.addColorStop(0, '#313a70');
    ground.addColorStop(0.55, PALETTE.ground);
    ground.addColorStop(1, '#1a2048');
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    // Worn grass/dirt patches and scattered fairground litter sparkle.
    for (let i = 0; i < 260; i += 1) {
      ctx.fillStyle = rng() < 0.5 ? 'rgba(70,84,140,0.35)' : 'rgba(24,30,66,0.4)';
      ctx.beginPath();
      ctx.ellipse(rng() * WORLD.width, rng() * WORLD.height, 40 + rng() * 150, 26 + rng() * 90, rng() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 900; i += 1) {
      ctx.fillStyle = `rgba(255,217,138,${0.05 + rng() * 0.13})`;
      ctx.fillRect(rng() * WORLD.width, rng() * WORLD.height, 3, 3);
    }
    // Ferris plaza.
    ctx.fillStyle = '#3d3468';
    ctx.beginPath(); ctx.arc(FERRIS.x, FERRIS.y, FERRIS.radius + 62, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.5)';
    ctx.lineWidth = 4;
    ctx.setLineDash([16, 14]);
    ctx.beginPath(); ctx.arc(FERRIS.x, FERRIS.y, FERRIS.radius + 44, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    this.paintShortcut(ctx, rng);
    this.paintTrack(ctx, rng);
    // Decor sorted by y so nearer tents overlap farther ones.
    const sorted = [...this.decor].sort((a, b) => a.y - b.y);
    for (const item of sorted) {
      if (item.kind === 'tent') this.paintTent(ctx, item);
      else if (item.kind === 'cart') this.paintParkedCart(ctx, item);
      else if (item.kind === 'tree') this.paintTree(ctx, item, rng);
      else if (item.kind === 'pole') this.paintPole(ctx, item);
    }
    this.paintStringLights(ctx);
    this.paintBunting(ctx);
    this.paintStartLine(ctx);
  }

  traceCenterline(ctx) {
    const pts = TRACK.points;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  }

  paintTrack(ctx, rng) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // Warm light spill + drop shadow under the road.
    ctx.strokeStyle = 'rgba(255,180,94,0.13)';
    ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 64;
    this.traceCenterline(ctx); ctx.stroke();
    ctx.strokeStyle = 'rgba(5,4,20,0.55)';
    ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 26;
    ctx.save(); ctx.translate(10, 16); this.traceCenterline(ctx); ctx.stroke(); ctx.restore();
    // Kerbs: alternating red/cream segments just outside the asphalt.
    const pts = TRACK.points;
    for (let i = 0; i < pts.length; i += 4) {
      const a = pts[i], b = pts[(i + 4) % pts.length];
      ctx.strokeStyle = (Math.floor(i / 4) % 2 === 0) ? PALETTE.kerbRed : PALETTE.kerbWhite;
      ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 20;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // Asphalt with a lighter racing surface and worn centre.
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = TRACK_HALF_WIDTH * 2;
    this.traceCenterline(ctx); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,128,165,0.35)';
    ctx.lineWidth = TRACK_HALF_WIDTH * 2 - 54;
    this.traceCenterline(ctx); ctx.stroke();
    // Edge lines.
    for (const side of [-1, 1]) {
      ctx.strokeStyle = 'rgba(246,234,210,0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let i = 0; i <= pts.length; i += 2) {
        const p = pts[i % pts.length];
        const x = p.x + p.nx * side * (TRACK_HALF_WIDTH - 8);
        const y = p.y + p.ny * side * (TRACK_HALF_WIDTH - 8);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Centre dashes + tyre-polish speckles.
    ctx.strokeStyle = 'rgba(255,217,138,0.5)';
    ctx.lineWidth = 6;
    ctx.setLineDash([34, 40]);
    this.traceCenterline(ctx); ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 1400; i += 1) {
      const p = pts[Math.floor(rng() * pts.length)];
      const lateral = (rng() - 0.5) * TRACK_HALF_WIDTH * 1.8;
      ctx.fillStyle = rng() < 0.5 ? 'rgba(20,22,38,0.25)' : 'rgba(170,178,210,0.16)';
      ctx.fillRect(p.x + p.nx * lateral, p.y + p.ny * lateral, 4, 4);
    }
  }

  paintShortcut(ctx, rng) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#6e4c30';
    ctx.lineWidth = SHORTCUT.halfWidth * 2 + 22;
    ctx.beginPath(); ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay); ctx.lineTo(SHORTCUT.bx, SHORTCUT.by); ctx.stroke();
    ctx.strokeStyle = PALETTE.dirt;
    ctx.lineWidth = SHORTCUT.halfWidth * 2;
    ctx.beginPath(); ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay); ctx.lineTo(SHORTCUT.bx, SHORTCUT.by); ctx.stroke();
    // Wheel ruts + stones, and crates narrowing both mouths of the alley.
    for (const off of [-26, 26]) {
      ctx.strokeStyle = 'rgba(80,54,32,0.55)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay + off);
      ctx.lineTo(SHORTCUT.bx, SHORTCUT.by + off);
      ctx.stroke();
    }
    for (let i = 0; i < 130; i += 1) {
      const t = rng();
      ctx.fillStyle = 'rgba(60,40,24,0.5)';
      ctx.beginPath();
      ctx.arc(SHORTCUT.ax + (SHORTCUT.bx - SHORTCUT.ax) * t + (rng() - 0.5) * 90,
        SHORTCUT.ay + (SHORTCUT.by - SHORTCUT.ay) * t + (rng() - 0.5) * 90, 2 + rng() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const end of [{ x: SHORTCUT.ax, y: SHORTCUT.ay }, { x: SHORTCUT.bx, y: SHORTCUT.by }]) {
      for (const off of [-86, 86]) {
        this.paintCrate(ctx, end.x + off * 0.3, end.y + off, 44, rng() * 0.6);
      }
    }
    ctx.save();
    ctx.translate((SHORTCUT.ax + SHORTCUT.bx) / 2, SHORTCUT.ay - SHORTCUT.halfWidth - 26);
    ctx.font = `900 30px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,8,32,0.75)';
    roundedRect(ctx, -118, -30, 236, 44, 10); ctx.fill();
    ctx.fillStyle = PALETTE.bulb;
    ctx.fillText('GANG PINTAS →', 0, 4);
    ctx.restore();
  }

  paintCrate(ctx, x, y, size, rotation) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.fillStyle = 'rgba(5,4,20,0.4)';
    ctx.fillRect(-size / 2 + 5, -size / 2 + 8, size, size);
    ctx.fillStyle = '#a9743f';
    ctx.fillRect(-size / 2, -size / 2, size, size);
    ctx.strokeStyle = '#6e4c30';
    ctx.lineWidth = 4;
    ctx.strokeRect(-size / 2, -size / 2, size, size);
    ctx.beginPath();
    ctx.moveTo(-size / 2, -size / 2); ctx.lineTo(size / 2, size / 2);
    ctx.moveTo(size / 2, -size / 2); ctx.lineTo(-size / 2, size / 2);
    ctx.stroke();
    ctx.restore();
  }

  paintTent(ctx, tent) {
    ctx.save();
    ctx.translate(tent.x, tent.y);
    ctx.rotate(tent.angle + Math.PI / 2);
    const { w, h } = tent;
    ctx.fillStyle = 'rgba(5,4,20,0.45)';
    roundedRect(ctx, -w / 2 + 12, -h / 2 + 18, w, h, 14); ctx.fill();
    // Striped roof.
    ctx.save();
    roundedRect(ctx, -w / 2, -h / 2, w, h, 14);
    ctx.clip();
    const stripes = 7;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = tent.colors[i % 2];
      ctx.fillRect(-w / 2 + (w / stripes) * i, -h / 2, w / stripes + 1, h);
    }
    const shade = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    shade.addColorStop(0, 'rgba(255,240,200,0.22)');
    shade.addColorStop(0.5, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(10,6,30,0.34)');
    ctx.fillStyle = shade;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
    ctx.strokeStyle = 'rgba(20,14,40,0.6)';
    ctx.lineWidth = 3;
    roundedRect(ctx, -w / 2, -h / 2, w, h, 14); ctx.stroke();
    // Ridge pole + finial flag.
    ctx.strokeStyle = 'rgba(60,40,20,0.8)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-w / 2 + 8, 0); ctx.lineTo(w / 2 - 8, 0); ctx.stroke();
    ctx.fillStyle = tent.colors[0];
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(26, -9); ctx.lineTo(0, -18);
    ctx.closePath(); ctx.fill();
    // Scalloped awning + warm bulbs along the front edge.
    for (let x = -w / 2 + 12; x < w / 2 - 6; x += 24) {
      ctx.fillStyle = tent.colors[1];
      ctx.beginPath(); ctx.arc(x, h / 2, 12, 0, Math.PI); ctx.fill();
      ctx.fillStyle = PALETTE.bulb;
      ctx.beginPath(); ctx.arc(x, h / 2 + 12, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  paintParkedCart(ctx, cart) {
    ctx.save();
    ctx.translate(cart.x, cart.y);
    ctx.rotate(cart.angle);
    ctx.fillStyle = 'rgba(5,4,20,0.45)';
    ctx.beginPath(); ctx.ellipse(8, 14, 62, 42, 0, 0, Math.PI * 2); ctx.fill();
    // Wooden bed + glass case with jars.
    ctx.fillStyle = '#8a5a33';
    roundedRect(ctx, -52, -30, 104, 60, 8); ctx.fill();
    ctx.fillStyle = 'rgba(190,230,255,0.75)';
    roundedRect(ctx, 8, -26, 40, 52, 6); ctx.fill();
    const jarColors = ['#e63946', '#ffcf3f', '#57a64b', '#f4842c', '#ef6aa5', '#2a9d8f'];
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = jarColors[i];
      ctx.beginPath();
      ctx.arc(20 + (i % 2) * 18, -16 + Math.floor(i / 2) * 16, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#5d3d20';
    ctx.beginPath(); ctx.arc(-34, 34, 13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(34, 34, 13, 0, Math.PI * 2); ctx.fill();
    // Big striped umbrella over the back half.
    this.paintUmbrella(ctx, -24, 0, 44, cart.colors, 0);
    // Hand-painted sign.
    ctx.save();
    ctx.translate(0, 52);
    if (Math.cos(cart.angle) < 0) ctx.rotate(Math.PI);
    ctx.fillStyle = '#fff3d6';
    roundedRect(ctx, -46, -13, 92, 26, 5); ctx.fill();
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#7a2d12';
    ctx.font = `900 16px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(cart.sign, 0, 6);
    ctx.restore();
    ctx.restore();
  }

  /** Striped umbrella canopy seen from above: alternating wedges + scalloped rim. */
  paintUmbrella(ctx, x, y, radius, colors, rotation, alpha = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.globalAlpha = alpha;
    const wedges = 10;
    for (let i = 0; i < wedges; i += 1) {
      ctx.fillStyle = colors[i % 2];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, (i / wedges) * Math.PI * 2, ((i + 1) / wedges) * Math.PI * 2);
      ctx.closePath();
      ctx.fill();
    }
    const glow = ctx.createRadialGradient(-radius * 0.3, -radius * 0.3, 4, 0, 0, radius);
    glow.addColorStop(0, 'rgba(255,246,220,0.4)');
    glow.addColorStop(1, 'rgba(20,10,40,0.28)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,18,50,0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < wedges; i += 1) {
      const a = (i / wedges) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * radius, Math.sin(a) * radius, radius * 0.16, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#5d3d20';
    ctx.beginPath(); ctx.arc(0, 0, Math.max(3, radius * 0.09), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  paintTree(ctx, tree, rng) {
    ctx.save();
    ctx.translate(tree.x, tree.y);
    ctx.fillStyle = 'rgba(5,4,20,0.45)';
    ctx.beginPath(); ctx.ellipse(10, 16, tree.r, tree.r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    const greens = ['#1e4d3a', '#27634a', '#2f7a57', '#3a9168'];
    for (let i = 0; i < 9; i += 1) {
      const a = rng() * Math.PI * 2;
      const d = rng() * tree.r * 0.55;
      ctx.fillStyle = greens[Math.floor(rng() * greens.length)];
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, tree.r * (0.42 + rng() * 0.3), 0, Math.PI * 2);
      ctx.fill();
    }
    // Lanterns hung in the branches.
    for (let i = 0; i < 7; i += 1) {
      const a = rng() * Math.PI * 2;
      const d = tree.r * (0.35 + rng() * 0.55);
      const x = Math.cos(a) * d, y = Math.sin(a) * d;
      ctx.fillStyle = 'rgba(255,180,94,0.35)';
      ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.bulb;
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  paintPole(ctx, pole) {
    ctx.fillStyle = 'rgba(5,4,20,0.4)';
    ctx.beginPath(); ctx.ellipse(pole.x + 4, pole.y + 7, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a3560';
    ctx.beginPath(); ctx.arc(pole.x, pole.y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,180,94,0.32)';
    ctx.beginPath(); ctx.arc(pole.x, pole.y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.bulb;
    ctx.beginPath(); ctx.arc(pole.x, pole.y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff7e6';
    ctx.beginPath(); ctx.arc(pole.x - 2, pole.y - 2, 3, 0, Math.PI * 2); ctx.fill();
  }

  paintStringLights(ctx) {
    const poles = this.decor.filter((d) => d.kind === 'pole');
    for (const side of [-1, 1]) {
      const line = poles.filter((p) => p.side === side).sort((a, b) => a.index - b.index);
      for (let i = 0; i < line.length; i += 1) {
        const a = line[i], b = line[(i + 1) % line.length];
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        if (dist > 420) continue;
        ctx.strokeStyle = 'rgba(30,24,60,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + 16, b.x, b.y);
        ctx.stroke();
        const bulbs = Math.floor(dist / 34);
        for (let j = 1; j < bulbs; j += 1) {
          const t = j / bulbs;
          const x = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * ((a.x + b.x) / 2) + t * t * b.x;
          const y = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * ((a.y + b.y) / 2 + 16) + t * t * b.y;
          ctx.fillStyle = j % 3 === 0 ? '#ef6aa5' : j % 3 === 1 ? PALETTE.bulb : '#7ee0d2';
          ctx.beginPath(); ctx.arc(x, y + 5, 4, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }

  paintBunting(ctx) {
    const flagColors = ['#e63946', '#ffcf3f', '#2a9d8f', '#3a86ff', '#ef6aa5', '#f4842c'];
    for (const fraction of [0.03, 0.24, 0.42, 0.62, 0.86]) {
      const index = fraction * TRACK.points.length;
      const left = trackPoint(index, -(TRACK_HALF_WIDTH + 30));
      const right = trackPoint(index, TRACK_HALF_WIDTH + 30);
      ctx.strokeStyle = 'rgba(30,24,60,0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(left.x, left.y);
      ctx.quadraticCurveTo((left.x + right.x) / 2, (left.y + right.y) / 2 + 26, right.x, right.y);
      ctx.stroke();
      for (let j = 0; j < 13; j += 1) {
        const t = (j + 0.5) / 13;
        const x = (1 - t) * (1 - t) * left.x + 2 * (1 - t) * t * ((left.x + right.x) / 2) + t * t * right.x;
        const y = (1 - t) * (1 - t) * left.y + 2 * (1 - t) * t * ((left.y + right.y) / 2 + 26) + t * t * right.y;
        const angle = Math.atan2(right.y - left.y, right.x - left.x);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.fillStyle = flagColors[j % flagColors.length];
        ctx.beginPath();
        ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.lineTo(0, 24);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
  }

  paintStartLine(ctx) {
    const start = trackPoint(0, 0);
    ctx.save();
    ctx.translate(start.x, start.y);
    ctx.rotate(start.angle);
    const square = 26;
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 9; col += 1) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#f6ead2' : '#191430';
        ctx.fillRect(-square + row * square, -TRACK_HALF_WIDTH + col * (TRACK_HALF_WIDTH * 2 / 9),
          square, TRACK_HALF_WIDTH * 2 / 9 + 1);
      }
    }
    ctx.restore();
  }

  // ---- per-frame scene ---------------------------------------------------

  draw(ctx, world, camera, time) {
    ctx.fillStyle = PALETTE.nightDeep;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.save();
    ctx.translate(VIEW.width / 2, VIEW.height / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    const viewW = VIEW.width / camera.zoom, viewH = VIEW.height / camera.zoom;
    const sx = clamp(camera.x - viewW / 2, 0, WORLD.width);
    const sy = clamp(camera.y - viewH / 2, 0, WORLD.height);
    const sw = Math.min(viewW, WORLD.width - sx), sh = Math.min(viewH, WORLD.height - sy);
    if (sw > 0 && sh > 0) ctx.drawImage(this.staticLayer, sx, sy, sw, sh, sx, sy, sw, sh);

    this.drawFerrisWheel(ctx, time);
    this.drawCrowd(ctx, camera, time);
    this.drawBoostPads(ctx, world, time);
    this.drawSlicks(ctx, world, time);
    this.drawItemBoxes(ctx, world, time);
    this.drawBombs(ctx, world);
    const sortedKarts = [...world.karts].sort((a, b) => a.y - b.y);
    for (const kart of sortedKarts) this.drawKart(ctx, kart, time);
    this.drawRockets(ctx, world);
    this.drawGantry(ctx, time);
    this.drawParticles(ctx, world);
    this.drawFloaters(ctx, world);
    for (const kart of world.karts) this.drawNameTag(ctx, kart, time);
    ctx.restore();
  }

  drawFerrisWheel(ctx, time) {
    const { x, y, radius } = FERRIS;
    ctx.save();
    ctx.translate(x, y);
    // Shadow + support legs.
    ctx.fillStyle = 'rgba(5,4,20,0.4)';
    ctx.beginPath(); ctx.ellipse(26, radius * 0.62, radius * 0.95, radius * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a4a86';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-radius * 0.52, radius * 0.66); ctx.lineTo(0, -radius * 0.1);
    ctx.moveTo(radius * 0.52, radius * 0.66); ctx.lineTo(0, -radius * 0.1);
    ctx.stroke();
    // Rim as a tall ellipse: the wheel seen from a fairground drone's angle.
    const ry = radius * 1.02, rx = radius * 0.94;
    const wheelGlow = ctx.createRadialGradient(0, -radius * 0.12, 20, 0, -radius * 0.12, rx);
    wheelGlow.addColorStop(0, 'rgba(255,190,110,0.20)');
    wheelGlow.addColorStop(1, 'rgba(255,190,110,0.02)');
    ctx.fillStyle = wheelGlow;
    ctx.beginPath(); ctx.ellipse(0, -radius * 0.12, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 36; i += 1) {
      const a = time * 0.14 + (i / 36) * Math.PI * 2;
      ctx.fillStyle = i % 3 === 0 ? '#7ee0d2' : PALETTE.bulb;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rx * 0.78, -radius * 0.12 + Math.sin(a) * ry * 0.78, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#8f7cc0';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(0, -radius * 0.12, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(143,124,192,0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, -radius * 0.12, rx * 0.78, ry * 0.78, 0, 0, Math.PI * 2); ctx.stroke();
    const cabins = 12;
    const cabinColors = ['#e63946', '#ffcf3f', '#2a9d8f', '#3a86ff', '#ef6aa5', '#f4842c'];
    for (let i = 0; i < cabins; i += 1) {
      const a = time * 0.14 + (i / cabins) * Math.PI * 2;
      const cx = Math.cos(a) * rx;
      const cy = -radius * 0.12 + Math.sin(a) * ry;
      ctx.strokeStyle = 'rgba(200,190,240,0.6)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -radius * 0.12); ctx.lineTo(cx, cy); ctx.stroke();
      // Bulbs along the rim.
      ctx.fillStyle = i % 2 ? PALETTE.bulb : '#ef6aa5';
      ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
      // Hanging cabin, always upright.
      ctx.fillStyle = 'rgba(5,4,20,0.35)';
      roundedRect(ctx, cx - 21, cy + 12, 46, 34, 9); ctx.fill();
      ctx.fillStyle = cabinColors[i % cabinColors.length];
      roundedRect(ctx, cx - 23, cy + 4, 46, 34, 9); ctx.fill();
      ctx.fillStyle = 'rgba(220,240,255,0.9)';
      roundedRect(ctx, cx - 16, cy + 10, 32, 15, 5); ctx.fill();
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath(); ctx.arc(cx, cy + 2, 6, Math.PI, 0); ctx.fill();
    }
    // Hub star.
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(0, -radius * 0.12, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.arc(0, -radius * 0.12, 9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawCrowd(ctx, camera, time) {
    const shirtColors = ['#e63946', '#ffcf3f', '#2a9d8f', '#3a86ff', '#ef6aa5', '#f4842c', '#fff3d6', '#7b4bb7'];
    const skinColors = ['#f2c79b', '#d99e6a', '#b97a4e', '#8a5a38'];
    for (const stand of this.decor) {
      if (stand.kind !== 'crowd') continue;
      if (Math.abs(stand.x - camera.x) > 900 || Math.abs(stand.y - camera.y) > 620) continue;
      const rng = makeRng(stand.seed);
      ctx.save();
      ctx.translate(stand.x, stand.y);
      ctx.rotate(stand.angle + Math.PI / 2);
      ctx.fillStyle = 'rgba(5,4,20,0.4)';
      roundedRect(ctx, -stand.w / 2 + 8, -34, stand.w, 78, 12); ctx.fill();
      ctx.fillStyle = '#3d3468';
      roundedRect(ctx, -stand.w / 2, -42, stand.w, 78, 12); ctx.fill();
      for (let row = 0; row < 3; row += 1) {
        const count = Math.floor(stand.w / 30);
        for (let i = 0; i < count; i += 1) {
          const x = -stand.w / 2 + 18 + i * 30 + (rng() - 0.5) * 8;
          const bob = Math.sin(time * 5 + stand.phase + i * 1.3 + row) * 3;
          const y = -24 + row * 26 + bob;
          ctx.fillStyle = shirtColors[Math.floor(rng() * shirtColors.length)];
          ctx.beginPath(); ctx.ellipse(x, y + 9, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = skinColors[Math.floor(rng() * skinColors.length)];
          ctx.beginPath(); ctx.arc(x, y, 7.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(30,20,40,0.85)';
          ctx.beginPath(); ctx.arc(x, y - 2.5, 7.5, Math.PI, 0); ctx.fill();
        }
      }
      // Barrier rail facing the road.
      ctx.fillStyle = '#c9c4e8';
      ctx.fillRect(-stand.w / 2, 38, stand.w, 5);
      ctx.restore();
    }
  }

  drawBoostPads(ctx, world, time) {
    for (const pad of world.pads) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.angle);
      const pulse = 0.75 + Math.sin(time * 7 + pad.x) * 0.25;
      ctx.fillStyle = `rgba(255,90,40,${0.3 * pulse})`;
      roundedRect(ctx, -40, -34, 80, 68, 12); ctx.fill();
      ctx.strokeStyle = `rgba(255,160,60,${pulse})`;
      ctx.lineWidth = 4;
      roundedRect(ctx, -40, -34, 80, 68, 12); ctx.stroke();
      ctx.fillStyle = `rgba(255,207,63,${pulse})`;
      for (const off of [-22, 2]) {
        ctx.beginPath();
        ctx.moveTo(off, -22); ctx.lineTo(off + 24, 0); ctx.lineTo(off, 22);
        ctx.lineTo(off + 10, 0);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }

  drawSlicks(ctx, world, time) {
    for (const slick of world.slicks) {
      ctx.save();
      ctx.translate(slick.x, slick.y);
      const wobble = 1 + Math.sin(time * 4 + slick.x) * 0.05;
      ctx.scale(wobble, wobble * 0.82);
      ctx.fillStyle = 'rgba(120,10,32,0.92)';
      ctx.beginPath();
      for (let i = 0; i < 9; i += 1) {
        const a = (i / 9) * Math.PI * 2;
        const r = slick.r * (0.82 + ((i * 37) % 10) / 28);
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.quadraticCurveTo(x, y, x, y);
      }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,90,80,0.75)';
      ctx.beginPath(); ctx.ellipse(-9, -8, 13, 6, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff4b33';
      for (const [x, y] of [[8, 6], [-14, 8], [2, -13]]) {
        ctx.beginPath(); ctx.ellipse(x, y, 6, 3, 0.7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  drawItemBoxes(ctx, world, time) {
    for (const box of world.boxes) {
      if (!box.active) continue;
      const bob = Math.sin(time * 3.2 + box.phase) * 6;
      ctx.save();
      ctx.translate(box.x, box.y);
      ctx.fillStyle = 'rgba(5,4,20,0.4)';
      ctx.beginPath(); ctx.ellipse(4, 24, 30, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,180,94,0.28)';
      ctx.beginPath(); ctx.arc(0, bob, 44 + Math.sin(time * 5 + box.phase) * 5, 0, Math.PI * 2); ctx.fill();
      ctx.translate(0, bob);
      ctx.rotate(Math.sin(time * 2 + box.phase) * 0.14);
      const grad = ctx.createLinearGradient(-26, -26, 26, 26);
      grad.addColorStop(0, '#ffdf8a');
      grad.addColorStop(0.55, '#f4842c');
      grad.addColorStop(1, '#c94f1e');
      ctx.fillStyle = grad;
      roundedRect(ctx, -27, -27, 54, 54, 10); ctx.fill();
      ctx.strokeStyle = '#7a2d12';
      ctx.lineWidth = 3.5;
      roundedRect(ctx, -27, -27, 54, 54, 10); ctx.stroke();
      ctx.fillStyle = '#e63946';
      ctx.fillRect(-27, -7, 54, 14);
      ctx.fillRect(-7, -27, 14, 54);
      ctx.fillStyle = '#fff7e6';
      ctx.font = `900 34px ${TITLE_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 2);
      ctx.restore();
    }
    ctx.textBaseline = 'alphabetic';
  }

  drawBombs(ctx, world) {
    for (const bomb of world.bombs) {
      ctx.save();
      // Target ring + shadow on the ground, firecracker arcing above it.
      ctx.strokeStyle = 'rgba(179,136,255,0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.beginPath(); ctx.arc(bomb.tx, bomb.ty, 52, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(5,4,20,0.4)';
      ctx.beginPath(); ctx.ellipse(bomb.x + 6, bomb.y + 10, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.translate(bomb.x, bomb.y - (bomb.height || 0));
      ctx.fillStyle = '#c81e3a';
      roundedRect(ctx, -11, -20, 22, 40, 8); ctx.fill();
      ctx.fillStyle = '#ffcf3f';
      ctx.fillRect(-11, -6, 22, 9);
      ctx.strokeStyle = '#ffd98a';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.quadraticCurveTo(8, -32, 14, -30); ctx.stroke();
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath(); ctx.arc(15, -30, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  drawRockets(ctx, world) {
    for (const rocket of world.rockets) {
      ctx.save();
      ctx.translate(rocket.x, rocket.y);
      ctx.rotate(rocket.angle);
      ctx.fillStyle = 'rgba(5,4,20,0.35)';
      ctx.beginPath(); ctx.ellipse(2, 12, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
      // Flame.
      ctx.fillStyle = '#ffcf3f';
      ctx.beginPath();
      ctx.moveTo(-20, -7); ctx.lineTo(-42 - Math.random() * 12, 0); ctx.lineTo(-20, 7);
      ctx.closePath(); ctx.fill();
      // Sambal bottle body.
      ctx.fillStyle = '#e63946';
      roundedRect(ctx, -20, -11, 38, 22, 9); ctx.fill();
      ctx.fillStyle = '#fff3d6';
      roundedRect(ctx, -8, -11, 16, 22, 3); ctx.fill();
      ctx.fillStyle = '#c81e3a';
      ctx.font = `900 11px ${TITLE_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, 4);
      ctx.fillStyle = '#7a2d12';
      ctx.beginPath();
      ctx.moveTo(18, -7); ctx.lineTo(32, 0); ctx.lineTo(18, 7);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4842c';
      ctx.beginPath();
      ctx.moveTo(-18, -10); ctx.lineTo(-30, -20); ctx.lineTo(-12, -12);
      ctx.moveTo(-18, 10); ctx.lineTo(-30, 20); ctx.lineTo(-12, 12);
      ctx.fill();
      ctx.restore();
    }
  }

  drawKart(ctx, kart, time) {
    const def = kart.def;
    ctx.save();
    ctx.translate(kart.x, kart.y);
    if (kart.isPlayer) {
      ctx.strokeStyle = `rgba(255,207,63,${0.65 + Math.sin(time * 6) * 0.3})`;
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 9]);
      ctx.beginPath(); ctx.arc(0, 0, 46, time * 1.6, time * 1.6 + Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.rotate(kart.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(5,4,20,0.45)';
    ctx.beginPath(); ctx.ellipse(5, 10, 40, 27, 0, 0, Math.PI * 2); ctx.fill();
    // Wheels (front pair steers).
    for (const [wx, wy, front] of [[24, -24, 1], [24, 24, 1], [-25, -25, 0], [-25, 25, 0]]) {
      ctx.save();
      ctx.translate(wx, wy);
      if (front) ctx.rotate(kart.steerVis * 0.42);
      ctx.fillStyle = '#191430';
      roundedRect(ctx, -11, -6, 22, 12, 5); ctx.fill();
      ctx.fillStyle = '#c9c4e8';
      ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#565b78';
      ctx.lineWidth = 2;
      const spoke = kart.wheelSpin;
      ctx.beginPath();
      ctx.moveTo(Math.cos(spoke) * -4, Math.sin(spoke) * -4);
      ctx.lineTo(Math.cos(spoke) * 4, Math.sin(spoke) * 4);
      ctx.stroke();
      ctx.restore();
    }
    // Wooden cart bed with painted side panels.
    ctx.fillStyle = '#8a5a33';
    roundedRect(ctx, -37, -24, 74, 48, 10); ctx.fill();
    ctx.fillStyle = def.body;
    roundedRect(ctx, -37, -24, 74, 12, 6); ctx.fill();
    roundedRect(ctx, -37, 12, 74, 12, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,247,230,0.28)';
    roundedRect(ctx, -37, -24, 74, 48, 10); ctx.fill();
    ctx.fillStyle = 'rgba(255,247,230,0.9)';
    for (let x = -30; x <= 30; x += 12) {
      ctx.beginPath(); ctx.arc(x, -18, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, 18, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    // Glass display case at the front, jars of toppings inside.
    ctx.fillStyle = 'rgba(190,230,255,0.88)';
    roundedRect(ctx, 15, -18, 20, 36, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,30,0.8)';
    ctx.lineWidth = 2;
    roundedRect(ctx, 15, -18, 20, 36, 5); ctx.stroke();
    const jarColors = ['#e63946', '#ffcf3f', '#57a64b', '#f4842c'];
    jarColors.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(21 + (i % 2) * 9, -9 + Math.floor(i / 2) * 18, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    // Headlamps.
    for (const side of [-1, 1]) {
      ctx.fillStyle = 'rgba(255,217,138,0.35)';
      ctx.beginPath(); ctx.arc(38, side * 14, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.beginPath(); ctx.arc(33, side * 14, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    // Driver: torso, arms to the handlebar, helmet with visor stripe.
    ctx.fillStyle = def.helmet;
    ctx.beginPath(); ctx.ellipse(-6, 0, 13, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d99e6a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -10); ctx.lineTo(9, -13);
    ctx.moveTo(-4, 10); ctx.lineTo(9, 13);
    ctx.stroke();
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath(); ctx.arc(-7, 0, 9.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = def.helmet;
    ctx.beginPath(); ctx.arc(-8.5, 0, 9.5, Math.PI * 0.45, Math.PI * 1.55); ctx.fill();
    ctx.fillStyle = def.body;
    ctx.beginPath(); ctx.arc(-8.5, 0, 9.5, Math.PI * 0.85, Math.PI * 1.15); ctx.fill();
    // The signature payung: big striped umbrella over the rear, tilted with drift.
    const tilt = kart.drifting ? kart.driftDir * 0.16 : Math.sin(time * 3 + kart.id) * 0.03;
    this.paintUmbrella(ctx, -31, tilt * 30, 25, def.umbrella, tilt, 0.96);
    if (kart.hitFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${kart.hitFlash * 1.4})`;
      ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Kerupuk shield bubble + spin stars, unrotated.
    if (kart.shield) {
      ctx.save();
      ctx.translate(kart.x, kart.y);
      ctx.fillStyle = 'rgba(255,209,102,0.18)';
      ctx.strokeStyle = 'rgba(255,209,102,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 48 + Math.sin(time * 6) * 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,243,214,0.9)';
      for (let i = 0; i < 8; i += 1) {
        const a = time * 1.8 + (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 48, Math.sin(a) * 48, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (kart.spinTimer > 0) {
      ctx.save();
      ctx.translate(kart.x, kart.y - 34);
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `900 20px ${TITLE_FONT}`;
      ctx.textAlign = 'center';
      for (let i = 0; i < 3; i += 1) {
        const a = time * 9 + i * 2.1;
        ctx.fillText('★', Math.cos(a) * 22, Math.sin(a) * 8);
      }
      ctx.restore();
    }
  }

  drawNameTag(ctx, kart, time) {
    ctx.save();
    ctx.translate(kart.x, kart.y - 58);
    ctx.font = `900 15px ${TITLE_FONT}`;
    const label = kart.isPlayer ? '▼ KAMU' : kart.def.name;
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = kart.isPlayer ? 'rgba(255,207,63,0.94)' : 'rgba(16,12,44,0.78)';
    roundedRect(ctx, -w / 2, -13, w, 24, 8); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#4a2c00' : PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 5);
    ctx.restore();
  }

  drawGantry(ctx, time) {
    const start = trackPoint(0, 0);
    const left = trackPoint(0, -(TRACK_HALF_WIDTH + 36));
    const right = trackPoint(0, TRACK_HALF_WIDTH + 36);
    ctx.save();
    for (const post of [left, right]) {
      ctx.fillStyle = '#4a3560';
      roundedRect(ctx, post.x - 10, post.y - 10, 20, 20, 5); ctx.fill();
      ctx.fillStyle = PALETTE.bulb;
      ctx.beginPath(); ctx.arc(post.x, post.y, 6.5, 0, Math.PI * 2); ctx.fill();
    }
    // Overhead banner, kept horizontal so it reads from the chase camera.
    const bannerW = 540, bannerH = 58;
    const bx = start.x - bannerW / 2, by = start.y - bannerH / 2 - 6;
    ctx.strokeStyle = 'rgba(200,190,240,0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y); ctx.lineTo(bx + 26, by + bannerH);
    ctx.moveTo(right.x, right.y); ctx.lineTo(bx + bannerW - 26, by + bannerH);
    ctx.stroke();
    ctx.fillStyle = 'rgba(5,4,20,0.45)';
    roundedRect(ctx, bx + 7, by + 11, bannerW, bannerH, 12); ctx.fill();
    const grad = ctx.createLinearGradient(bx, by, bx, by + bannerH);
    grad.addColorStop(0, '#e63946');
    grad.addColorStop(1, '#a41330');
    ctx.fillStyle = grad;
    roundedRect(ctx, bx, by, bannerW, bannerH, 12); ctx.fill();
    ctx.strokeStyle = PALETTE.bulb;
    ctx.lineWidth = 3;
    roundedRect(ctx, bx, by, bannerW, bannerH, 12); ctx.stroke();
    for (let x = bx + 20; x < bx + bannerW - 10; x += 32) {
      ctx.fillStyle = (Math.floor(x / 32) % 2 === 0) ? PALETTE.bulb : '#7ee0d2';
      ctx.beginPath(); ctx.arc(x, by + bannerH + 8 + Math.sin(time * 5 + x) * 1.5, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fff7e6';
    ctx.font = `900 36px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('★ PAYUNG PANAS GP ★', start.x, by + 41);
    ctx.restore();
  }

  drawParticles(ctx, world) {
    for (const p of world.particles) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawFloaters(ctx, world) {
    ctx.font = `900 21px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    for (const floater of world.floaters) {
      ctx.globalAlpha = clamp(floater.life, 0, 1);
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(16,12,44,0.9)';
      ctx.strokeText(floater.text, floater.x, floater.y);
      ctx.fillStyle = floater.color;
      ctx.fillText(floater.text, floater.x, floater.y);
    }
    ctx.globalAlpha = 1;
  }
}
