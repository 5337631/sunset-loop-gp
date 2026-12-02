// Everything the eye sees: the circuit, the cars, the particles and the
// HUD. The camera follows the player's car; the HUD is drawn in screen
// space on top. All art is drawn in code — no images.
import { CAR, COIN, DRIVERS, FONT, NITRO, OIL, PAD, PALETTE, RACE, VIEW } from './config.js';
import { TRACK } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHeart(ctx, x, y, size, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(8, 14);
  ctx.bezierCurveTo(0, 8, -2, 2, 3, 0);
  ctx.bezierCurveTo(6, -1, 8, 2, 8, 4);
  ctx.bezierCurveTo(8, 2, 10, -1, 13, 0);
  ctx.bezierCurveTo(18, 2, 16, 8, 8, 14);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.restore();
}

function drawCoinIcon(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.gold;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#a86f00';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  /** On-screen pedals, in canvas pixels, for mouse driving. */
  const pedals = {
    left: { x: 548, y: 412, w: 62, h: 56 },
    right: { x: 618, y: 412, w: 62, h: 56 },
    brake: { x: 700, y: 412, w: 72, h: 56 },
    throttle: { x: 780, y: 402, w: 84, h: 66 },
    nitro: { x: 872, y: 412, w: 62, h: 56 },
  };

  function cameraFor(state, time) {
    const player = state.cars[0];
    const cx = player.x - VIEW.width / 2;
    const cy = player.y - VIEW.height / 2;
    return {
      x: Math.max(0, Math.min(TRACK.bounds.x + TRACK.bounds.width - VIEW.width, cx)),
      y: Math.max(0, Math.min(TRACK.bounds.y + TRACK.bounds.height - VIEW.height, cy)),
    };
  }

  function drawTrack(state, cam, time) {
    const { samples } = state.track;
    // Grass.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 40; i += 1) {
      const gx = ((i * 397) % 2800) - cam.x;
      const gy = ((i * 251) % 1600) - cam.y;
      if (gx > -90 && gx < VIEW.width + 90 && gy > -60 && gy < VIEW.height + 60) {
        ctx.beginPath();
        ctx.ellipse(gx, gy, 90, 46, (i % 5) * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Grandstands.
    for (const stand of state.track.stands) {
      const sx = stand.x - cam.x;
      const sy = stand.y - cam.y;
      if (sx < -160 || sx > VIEW.width + 160 || sy < -120 || sy > VIEW.height + 120) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(stand.heading);
      for (let s = 0; s < stand.seats; s += 1) {
        ctx.fillStyle = [PALETTE.standA, PALETTE.standB, PALETTE.standC][s % 3];
        ctx.fillRect(-70 + s * 6, -34, 96, 12);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        for (let d = 0; d < 12; d += 1) ctx.fillRect(-64 + d * 8, -34, 3, 12);
      }
      ctx.fillStyle = '#20242e';
      ctx.fillRect(-76, -22, 108, 8);
      ctx.restore();
    }
    // Asphalt ribbon.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(samples[0].x - cam.x, samples[0].y - cam.y);
    for (let i = 1; i < samples.length; i += 1) ctx.lineTo(samples[i].x - cam.x, samples[i].y - cam.y);
    ctx.closePath();
    ctx.strokeStyle = PALETTE.asphaltEdge;
    ctx.lineWidth = TRACK.halfWidth * 2 + 14;
    ctx.stroke();
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = TRACK.halfWidth * 2;
    ctx.stroke();
    // Red/white curbs on both edges.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (let i = 0; i < samples.length; i += 1) {
        const s = samples[i];
        const nx = Math.cos(s.heading + Math.PI / 2) * side * TRACK.halfWidth;
        const ny = Math.sin(s.heading + Math.PI / 2) * side * TRACK.halfWidth;
        if (i === 0) ctx.moveTo(s.x + nx - cam.x, s.y + ny - cam.y);
        else ctx.lineTo(s.x + nx - cam.x, s.y + ny - cam.y);
      }
      ctx.closePath();
      ctx.strokeStyle = side < 0 ? PALETTE.curbRed : PALETTE.curbWhite;
      ctx.lineWidth = 8;
      ctx.setLineDash([26, 26]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Centre dashes.
    ctx.beginPath();
    ctx.moveTo(samples[0].x - cam.x, samples[0].y - cam.y);
    for (let i = 1; i < samples.length; i += 1) ctx.lineTo(samples[i].x - cam.x, samples[i].y - cam.y);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.5)';
    ctx.lineWidth = 4;
    ctx.setLineDash([34, 44]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Start/finish chequered line.
    const s0 = samples[0];
    ctx.save();
    ctx.translate(s0.x - cam.x, s0.y - cam.y);
    ctx.rotate(s0.heading + Math.PI / 2);
    for (let row = -2; row < 2; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        ctx.fillStyle = (row + col) % 2 === 0 ? PALETTE.startWhite : PALETTE.startBlack;
        ctx.fillRect(col * 20 - 80, row * 11, 20, 11);
      }
    }
    ctx.restore();
    // Tyre stacks.
    for (const tyre of state.track.tyres) {
      const tx = tyre.x - cam.x;
      const ty = tyre.y - cam.y;
      if (tx < -30 || tx > VIEW.width + 30 || ty < -30 || ty > VIEW.height + 30) continue;
      ctx.fillStyle = '#181a20';
      ctx.beginPath();
      ctx.arc(tx, ty, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a3f4a';
      ctx.beginPath();
      ctx.arc(tx, ty, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Trees.
    for (const tree of state.track.trees) {
      const tx = tree.x - cam.x;
      const ty = tree.y - cam.y;
      if (tx < -30 || tx > VIEW.width + 30 || ty < -30 || ty > VIEW.height + 30) continue;
      ctx.fillStyle = '#2c5a28';
      ctx.beginPath();
      ctx.arc(tx, ty, tree.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4c8a44';
      ctx.beginPath();
      ctx.arc(tx - 3, ty - 3, tree.r * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPickups(state, cam, time) {
    const player = state.cars[0];
    for (const pad of state.pads) {
      const px = pad.x - cam.x;
      const py = pad.y - cam.y;
      if (px < -120 || px > VIEW.width + 120 || py < -120 || py > VIEW.height + 120) continue;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(pad.heading);
      ctx.fillStyle = 'rgba(55, 224, 255, 0.25)';
      roundRect(ctx, -PAD.length / 2, -PAD.width / 2, PAD.length, PAD.width, 10);
      ctx.fill();
      ctx.fillStyle = PALETTE.nitro;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 28 - 8, -26);
        ctx.lineTo(i * 28 + 12, 0);
        ctx.lineTo(i * 28 - 8, 26);
        ctx.lineTo(i * 28 + 2, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    for (const slick of state.oil) {
      if (slick.hit) continue;
      const ox = slick.x - cam.x;
      const oy = slick.y - cam.y;
      if (ox < -40 || ox > VIEW.width + 40 || oy < -40 || oy > VIEW.height + 40) continue;
      ctx.fillStyle = 'rgba(12, 10, 18, 0.85)';
      ctx.beginPath();
      ctx.ellipse(ox, oy, OIL.radius + 6, OIL.radius * 0.7, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 90, 220, 0.5)';
      ctx.beginPath();
      ctx.ellipse(ox - 4, oy - 3, 9, 5, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const coin of state.coins) {
      if (coin.taken || coin.lap !== player.lap) continue;
      const cx = coin.x - cam.x;
      const cy = coin.y - cam.y;
      if (cx < -30 || cx > VIEW.width + 30 || cy < -30 || cy > VIEW.height + 30) continue;
      const pulse = 1 + Math.sin(time * 5 + coin.phase) * 0.12;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);
      ctx.beginPath();
      ctx.arc(0, 0, COIN.radius + 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
      ctx.fill();
      drawCoinIcon(ctx, 0, 0, COIN.radius);
      ctx.restore();
    }
  }

  function drawCar(car, cam, time) {
    const x = car.x - cam.x;
    const y = car.y - cam.y;
    if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(car.heading);
    if (car.invulnerable > 0 && Math.floor(time * 10) % 2 === 0) ctx.globalAlpha = 0.45;
    // Nitro flame.
    if (car.boosting) {
      ctx.fillStyle = `rgba(55, 224, 255, ${0.5 + Math.random() * 0.3})`;
      ctx.beginPath();
      ctx.moveTo(-CAR.length / 2, -7);
      ctx.lineTo(-CAR.length / 2 - 22 - Math.random() * 10, 0);
      ctx.lineTo(-CAR.length / 2, 7);
      ctx.closePath();
      ctx.fill();
    }
    // Wheels.
    ctx.fillStyle = '#101216';
    for (const [wx, wy] of [[-11, -11], [11, -11], [-11, 11], [11, 11]]) {
      roundRect(ctx, wx - 5, wy - 3, 10, 6, 2);
      ctx.fill();
    }
    // Body by silhouette.
    const d = car.driver;
    ctx.fillStyle = d.colour;
    if (d.body === 'van') roundRect(ctx, -19, -10, 38, 20, 5);
    else if (d.body === 'pickup') roundRect(ctx, -18, -9, 36, 18, 7);
    else roundRect(ctx, -17, -9, 34, 18, 8);
    ctx.fill();
    ctx.fillStyle = d.dark;
    if (d.body === 'comet') {
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(20, -5);
      ctx.lineTo(20, 5);
      ctx.closePath();
      ctx.fill();
    }
    if (d.body === 'pickup') {
      ctx.fillRect(-16, -7, 12, 14);
    } else {
      // Cabin / windshield.
      ctx.fillStyle = '#18202e';
      roundRect(ctx, -4, -7, 12, 14, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(140, 210, 255, 0.6)';
      roundRect(ctx, 4, -6, 5, 12, 2);
      ctx.fill();
    }
    if (d.body === 'coupe' || d.body === 'comet') {
      // Spoiler.
      ctx.fillStyle = d.dark;
      ctx.fillRect(-19, -10, 3, 20);
    }
    // Headlights.
    ctx.fillStyle = '#fff6c9';
    ctx.fillRect(15, -7, 2, 4);
    ctx.fillRect(15, 3, 2, 4);
    // Number on the roof.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.index + 1), -1, 0);
    ctx.restore();
    // Player marker.
    if (car.index === 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(x, y - 30);
      ctx.lineTo(x - 7, y - 40);
      ctx.lineTo(x + 7, y - 40);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawMinimap(state) {
    const { samples } = state.track;
    const bx = 16;
    const by = 356;
    const bw = 196;
    const bh = 108;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, bx, by, bw, bh, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    const minX = TRACK.bounds.x;
    const minY = TRACK.bounds.y;
    const sx = bw / TRACK.bounds.width;
    const sy = bh / TRACK.bounds.height;
    const mapX = (x) => bx + (x - minX) * sx;
    const mapY = (y) => by + (y - minY) * sy;
    ctx.beginPath();
    ctx.moveTo(mapX(samples[0].x), mapY(samples[0].y));
    for (let i = 1; i < samples.length; i += 1) ctx.lineTo(mapX(samples[i].x), mapY(samples[i].y));
    ctx.closePath();
    ctx.strokeStyle = '#8a93a8';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#e8ecf5';
    ctx.lineWidth = 2;
    ctx.stroke();
    for (const car of state.cars) {
      ctx.fillStyle = car.driver.colour;
      ctx.beginPath();
      ctx.arc(mapX(car.x), mapY(car.y), car.index === 0 ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (car.index === 0) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  function drawHud(state, screen, time) {
    const player = state.cars[0];
    // Top bar.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, VIEW.width, 48);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 48, VIEW.width, 2);
    ctx.textBaseline = 'middle';
    // Lap + position, top left.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 18, 25);
    ctx.fillStyle = player.position === 1 ? PALETTE.gold : PALETTE.text;
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillText(ORDINAL[player.position - 1] + ' / 6', 150, 25);
    // Score, top centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillText('SCORE', VIEW.width / 2, 13);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillText(String(state.score).padStart(6, '0'), VIEW.width / 2, 32);
    // Lives + coins, top right.
    for (let i = 0; i < 3; i += 1) {
      drawHeart(ctx, VIEW.width - 170 + i * 26, 24, 18, i < state.lives ? '#ff5964' : 'rgba(255,255,255,0.18)');
    }
    drawCoinIcon(ctx, VIEW.width - 78, 24, 10);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillText(`x ${state.coinCount}`, VIEW.width - 62, 25);
    // Speed + nitro, bottom right.
    const kmh = Math.round(player.speed * 0.45);
    ctx.textAlign = 'right';
    ctx.fillStyle = player.boosting ? PALETTE.nitro : PALETTE.text;
    ctx.font = 'bold 34px ' + FONT;
    ctx.fillText(`${kmh}`, VIEW.width - 24, 396);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('km/h', VIEW.width - 24, 422);
    ctx.fillStyle = 'rgba(10,14,26,0.6)';
    roundRect(ctx, VIEW.width - 184, 434, 160, 12, 6);
    ctx.fill();
    ctx.fillStyle = player.boosting ? PALETTE.nitro : PALETTE.gold;
    roundRect(ctx, VIEW.width - 184, 434, 160 * (player.nitro / NITRO.max), 12, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 11px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('NITRO — hold SPACE', VIEW.width - 184, 460);
    // Best lap.
    if (player.bestLap) {
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.muted;
      ctx.font = 'bold 13px ' + FONT;
      ctx.fillText(`BEST LAP ${formatTime(player.bestLap)}`, 230, 372);
    }
    // Race clock.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 16px ' + FONT;
    ctx.fillText(formatTime(state.raceTime), 230, 392);
    // Lap message banner (not over the results panel).
    if (state.messageTime > 0 && state.message && screen !== SCREEN_OVER) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 44px ' + FONT;
      ctx.fillStyle = 'rgba(10,14,26,0.55)';
      const w = ctx.measureText(state.message).width + 60;
      roundRect(ctx, VIEW.width / 2 - w / 2, 96, w, 62, 12);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(state.message, VIEW.width / 2, 128);
    }
    drawMinimap(state);
    if (screen === SCREEN_PLAY) drawPedals();
  }

  function drawPedals() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labels = { left: '◀', right: '▶', brake: 'BRK', throttle: 'GAS', nitro: 'N₂O' };
    for (const [name, rect] of Object.entries(pedals)) {
      ctx.fillStyle = 'rgba(10,14,26,0.45)';
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 15px ' + FONT;
      ctx.fillText(labels[name], rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(8, 10, 24, 0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 64px ' + FONT;
    ctx.fillText('SUNSET LOOP GP', VIEW.width / 2, 130);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillText('Six cars. Three laps. One sunset circuit — out-drive them all.', VIEW.width / 2, 168);
    ctx.fillStyle = '#ffb020';
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillText('Press SPACE or click to start', VIEW.width / 2, 250);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '16px ' + FONT;
    ctx.fillText('↑ / W accelerate · ↓ / S brake · ← → / A D steer · SPACE nitro · P pause · R restart', VIEW.width / 2, 292);
    ctx.fillText('Coins feed your nitro · cyan pads boost · oil spins you out · 3 hits and you are done', VIEW.width / 2, 318);
    if (best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 18px ' + FONT;
      ctx.fillText(`BEST SCORE ${best}`, VIEW.width / 2, 356);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px ' + FONT;
    ctx.fillText('An original game — code-drawn art, synthesized sound, no downloads.', VIEW.width / 2, 396);
  }

  function drawCountdown(state) {
    const n = Math.ceil(state.countdown);
    ctx.textAlign = 'center';
    ctx.fillStyle = n === 0 ? '#7dff6a' : PALETTE.gold;
    ctx.font = 'bold 110px ' + FONT;
    ctx.fillText(n <= 0 ? 'GO!' : String(n), VIEW.width / 2, 240);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillText('Hold ↑ to launch — first to the line wins the corner', VIEW.width / 2, 300);
  }

  function drawOver(state, best) {
    const player = state.cars[0];
    ctx.fillStyle = 'rgba(8, 10, 24, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const panelW = 560;
    const panelH = 300;
    const px = VIEW.width / 2 - panelW / 2;
    const py = 84;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, px, py, panelW, panelH, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = state.dnf ? PALETTE.danger : PALETTE.gold;
    ctx.font = 'bold 40px ' + FONT;
    ctx.fillText(state.dnf ? 'CRASHED OUT' : `FINISH — ${ORDINAL[player.position - 1].toUpperCase()}!`, VIEW.width / 2, py + 52);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 14px ' + FONT;
    ctx.fillText('FINAL SCORE', VIEW.width / 2, py + 96);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 52px ' + FONT;
    ctx.fillText(String(state.score), VIEW.width / 2, py + 146);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px ' + FONT;
    const lapText = player.bestLap ? `BEST LAP ${formatTime(player.bestLap)}` : 'NO LAP FINISHED';
    ctx.fillText(`${lapText}   ·   TIME ${formatTime(state.raceTime)}   ·   COINS ${state.coinCount}`, VIEW.width / 2, py + 196);
    ctx.fillStyle = state.score > best && best >= 0 ? PALETTE.gold : PALETTE.muted;
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillText(state.score > best ? 'NEW BEST!' : `BEST ${Math.max(best, state.score)}`, VIEW.width / 2, py + 232);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillText('Press R or SPACE to race again', VIEW.width / 2, py + 268);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 10, 24, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 48px ' + FONT;
    ctx.fillText('PAUSED', VIEW.width / 2, 220);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px ' + FONT;
    ctx.fillText('P / Esc to resume · R to restart', VIEW.width / 2, 262);
  }

  return {
    pedals,
    draw(state, screen, best, time) {
      const cam = cameraFor(state, time);
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      drawTrack(state, cam, time);
      drawPickups(state, cam, time);
      // Skid marks under the cars.
      ctx.strokeStyle = 'rgba(20, 20, 26, 0.5)';
      ctx.lineWidth = 5;
      for (const skid of state.skid) {
        const sx = skid.x - cam.x;
        const sy = skid.y - cam.y;
        ctx.beginPath();
        ctx.moveTo(sx - Math.cos(skid.heading) * 8, sy - Math.sin(skid.heading) * 8);
        ctx.lineTo(sx + Math.cos(skid.heading) * 8, sy + Math.sin(skid.heading) * 8);
        ctx.stroke();
      }
      const order = [...state.cars].sort((a, b) => a.y - b.y);
      for (const car of order) drawCar(car, cam, time);
      // Sparks.
      for (const spark of state.sparks) {
        ctx.fillStyle = `rgba(255, 200, 80, ${Math.max(0, spark.life * 2)})`;
        ctx.fillRect(spark.x - cam.x - 2, spark.y - cam.y - 2, 4, 4);
      }
      drawHud(state, screen, time);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PLAY && state.phase === 'countdown') drawCountdown(state);
      else if (screen === SCREEN_OVER) drawOver(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
    },
  };
}

function formatTime(seconds) {
  const total = Math.max(0, seconds);
  const minutes = Math.floor(total / 60);
  const secs = Math.floor(total % 60);
  const tenths = Math.floor((total * 10) % 10);
  return `${minutes}:${String(secs).padStart(2, '0')}.${tenths}`;
}
