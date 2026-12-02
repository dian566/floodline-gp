// Everything the eye sees: the grass and grandstands, the asphalt loop with its
// red-and-white curbs, the flood water spreading lap by lap, the four cars, the spray
// they throw up, and the HUD — lap, speed, position and time — kept off the road.
// The canvas is a fixed 1280x720 logical area scaled to the window; the whole circuit
// fits in one frame, so the track reads in a single screenshot.
import { FIELD, FONT, PALETTE, RACE, TRACK_HALF_WIDTH } from './config.js';
import { activeFloodZones, arcAt, pointAhead, START_INDEX, TRACK_HEADINGS, TRACK_LENGTH, TRACK_POINTS } from './track.js';
import { formatTime } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TREES = [
  [90, 120, 26], [210, 90, 22], [640, 90, 24], [980, 110, 22], [1210, 220, 24],
  [90, 420, 22], [90, 640, 26], [420, 660, 20], [1180, 640, 24], [1240, 480, 20],
  [620, 140, 18], [820, 660, 22], [1050, 660, 18], [240, 120, 18],
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function strokeLoop(ctx, width, colour) {
  ctx.beginPath();
  TRACK_POINTS.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = FIELD.width;
    canvas.height = FIELD.height;
    canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
  }
  window.addEventListener('resize', resize);
  resize();

  function drawGrass(time) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Mow stripes across the infield.
    ctx.fillStyle = PALETTE.grassLight;
    for (let x = 0; x < FIELD.width; x += 160) {
      ctx.fillRect(x, 0, 80, FIELD.height);
    }
    ctx.fillStyle = PALETTE.grassDark;
    for (let x = 80; x < FIELD.width; x += 160) {
      ctx.fillRect(x, 0, 80, FIELD.height);
    }
    // The beach the circuit is named after: sand along the bottom edge, past the straight.
    ctx.fillStyle = PALETTE.sand;
    ctx.fillRect(0, 668, FIELD.width, 52);
    ctx.fillStyle = '#1f8fe8';
    ctx.fillRect(0, 706, FIELD.width, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let x = 40; x < FIELD.width; x += 90) {
      const wobble = Math.sin(time * 1.4 + x * 0.05) * 3;
      ctx.fillRect(x, 704 + wobble, 46, 2);
    }
    // Trees dotted around the outside.
    for (const [x, y, r] of TREES) {
      ctx.fillStyle = '#5a3d24';
      ctx.fillRect(x - 2, y, 4, 10);
      ctx.fillStyle = PALETTE.tree;
      ctx.beginPath();
      ctx.arc(x, y - 6, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.arc(x - r * 0.3, y - 6 - r * 0.3, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    // The grandstand behind the start/finish straight.
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(430, 636, 460, 26);
    ctx.fillStyle = '#6e4527';
    for (let x = 440; x < 880; x += 24) ctx.fillRect(x, 640, 16, 18);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('F L O O D L I N E   G R A N D S T A N D', 660, 632);
  }

  function drawCurbs() {
    // Red-and-white curbs on the outside of the six sharpest corners.
    const corners = [0.16, 0.30, 0.44, 0.58, 0.74, 0.88];
    for (const frac of corners) {
      const centre = Math.floor(frac * TRACK_POINTS.length);
      for (let k = -7; k <= 7; k += 1) {
        const i = (centre + k + TRACK_POINTS.length) % TRACK_POINTS.length;
        const [x, y] = TRACK_POINTS[i];
        const h = TRACK_HEADINGS[i];
        const nx = -Math.sin(h);
        const ny = Math.cos(h);
        ctx.fillStyle = (k % 2 === 0) ? PALETTE.curbRed : PALETTE.curbWhite;
        ctx.beginPath();
        ctx.arc(x + nx * (TRACK_HALF_WIDTH + 3), y + ny * (TRACK_HALF_WIDTH + 3), 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawTrack() {
    strokeLoop(ctx, TRACK_HALF_WIDTH * 2 + 12, '#2c313a');
    strokeLoop(ctx, TRACK_HALF_WIDTH * 2, PALETTE.asphalt);
    // White edge lines.
    strokeLoop(ctx, TRACK_HALF_WIDTH * 2 - 6, 'rgba(232,232,232,0.0)');
    ctx.setLineDash([26, 30]);
    strokeLoop(ctx, 3, 'rgba(255,255,255,0.28)');
    ctx.setLineDash([]);
    drawCurbs();
    // Start/finish: a chequered band across the straight.
    const s = TRACK_POINTS[START_INDEX];
    const h = TRACK_HEADINGS[START_INDEX];
    ctx.save();
    ctx.translate(s[0], s[1]);
    ctx.rotate(h);
    for (let row = -2; row < 2; row += 1) {
      for (let col = -TRACK_HALF_WIDTH; col < TRACK_HALF_WIDTH; col += 12) {
        ctx.fillStyle = ((row + col / 12) % 2 === 0) ? '#111111' : '#ffffff';
        ctx.fillRect(col, row * 6, 12, 6);
      }
    }
    ctx.restore();
    // Boost pads: orange chevrons across the asphalt.
    for (const pad of [
      { x: 520, y: 597, a: 0 },
      { x: 905, y: 210, a: Math.PI },
      { x: 165, y: 420, a: Math.PI / 2 },
    ]) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.a);
      ctx.fillStyle = PALETTE.boost;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 10 - 8, -TRACK_HALF_WIDTH + 8);
        ctx.lineTo(i * 10 + 8, -TRACK_HALF_WIDTH + 8);
        ctx.lineTo(i * 10 + 18, 0);
        ctx.lineTo(i * 10 + 8, TRACK_HALF_WIDTH - 8);
        ctx.lineTo(i * 10 - 8, TRACK_HALF_WIDTH - 8);
        ctx.lineTo(i * 10 + 2, 0);
        ctx.closePath();
        ctx.globalAlpha = 0.9;
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawWater(state, time) {
    const lap = Math.min(RACE.laps, Math.max(...state.cars.map((c) => c.lap)));
    for (const z of activeFloodZones(lap)) {
      // The pool itself: deep blue in the middle, lighter at the edge, shimmering.
      const grad = ctx.createRadialGradient(z.x, z.y, 8, z.x, z.y, z.r);
      grad.addColorStop(0, 'rgba(31,143,232,0.88)');
      grad.addColorStop(0.7, 'rgba(31,143,232,0.62)');
      grad.addColorStop(1, 'rgba(31,143,232,0.18)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fill();
      // Ripples travelling outward, so the water reads as water even in a still frame.
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      for (let k = 0; k < 3; k += 1) {
        const rr = ((time * 22 + k * 40) % z.r);
        ctx.globalAlpha = 0.55 * (1 - rr / z.r);
        ctx.beginPath();
        ctx.arc(z.x, z.y, Math.max(6, rr), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Sparkles on the surface.
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let k = 0; k < 8; k += 1) {
        const a = (k * 2.4 + time * 0.3) % (Math.PI * 2);
        const rr = z.r * (0.25 + ((k * 37) % 60) / 100);
        ctx.fillRect(z.x + Math.cos(a) * rr, z.y + Math.sin(a) * rr, 3, 3);
      }
      // A small warning label so the flood reads as a feature, not a puddle.
      ctx.font = `800 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0b3d66';
      ctx.strokeText('⚠ FLOODED', z.x, z.y - z.r - 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('⚠ FLOODED', z.x, z.y - z.r - 8);
    }
  }

  function drawCar(car, time) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    roundRect(ctx, -17 + 3, -9 + 4, 36, 20, 6);
    ctx.fill();
    // Body.
    ctx.fillStyle = car.colour;
    roundRect(ctx, -18, -9, 36, 18, 6);
    ctx.fill();
    ctx.fillStyle = car.dark;
    roundRect(ctx, -18, -9, 36, 5, 5);
    ctx.fill();
    // Nose stripe and cockpit.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(10, -3, 7, 6);
    ctx.fillStyle = '#10151d';
    roundRect(ctx, -4, -6, 12, 12, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,220,255,0.9)';
    roundRect(ctx, -2, -4, 8, 8, 2);
    ctx.fill();
    // Number on the roof.
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(car.number, -10, 0);
    // Boost flame.
    if (car.boost > 0) {
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath();
      ctx.moveTo(-18, -5);
      ctx.lineTo(-30 - Math.random() * 8, 0);
      ctx.lineTo(-18, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Name tag above the car, so rivals read as rivals.
    ctx.fillStyle = 'rgba(10,14,20,0.72)';
    const label = car.player ? 'YOU' : car.name;
    ctx.font = `700 11px ${FONT}`;
    const w = ctx.measureText(label).width + 10;
    roundRect(ctx, car.x - w / 2, car.y - 34, w, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, car.x, car.y - 26);
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(20,26,36,0.88)';
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawHud(state, screen) {
    const player = state.cars.find((c) => c.player);
    const pos = state.cars.slice().sort((a, b) => {
      const pa = (a.lap - 1) * TRACK_LENGTH + arcAt(a.sample);
      const pb = (b.lap - 1) * TRACK_LENGTH + arcAt(b.sample);
      return pb - pa;
    }).findIndex((c) => c.player) + 1;
    const kmh = Math.round(Math.abs(player.speed) * 0.62);
    ctx.textBaseline = 'alphabetic';

    // Lap — the counter the brief asks for, big and top-left.
    panel(16, 12, 150, 64);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('LAP', 30, 32);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(`${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 30, 64);

    // Time and best lap, top-centre.
    panel(500, 12, 280, 64);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('TIME', 570, 32);
    ctx.fillText('BEST LAP', 710, 32);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText(formatTime(state.timeMs), 570, 62);
    ctx.fillText(formatTime(player.bestLapMs), 710, 62);

    // Position, top-right of the centre cluster.
    panel(796, 12, 96, 64);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('POS', 844, 32);
    ctx.fillStyle = pos === 1 ? PALETTE.gold : PALETTE.text;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(`P${pos}`, 844, 64);

    // Speed — the readout the brief asks for, big and bottom-right, off the road.
    panel(1112, 636, 152, 68);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SPEED', 1188, 656);
    ctx.fillStyle = player.boost > 0 ? PALETTE.boost : PALETTE.text;
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(`${kmh}`, 1188, 692);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('km/h', 1236, 692);

    // Lap progress: four dots riding the bar at the bottom, so the field reads at a glance.
    panel(16, 668, 420, 36);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText('RACE', 28, 691);
    const barX = 78;
    const barW = 330;
    ctx.fillStyle = '#2a3345';
    roundRect(ctx, barX, 680, barW, 10, 5);
    ctx.fill();
    for (const car of state.cars) {
      const frac = Math.min(1, ((car.lap - 1) * TRACK_LENGTH + arcAt(car.sample)) / (RACE.laps * TRACK_LENGTH));
      ctx.fillStyle = car.colour;
      ctx.beginPath();
      ctx.arc(barX + frac * barW, 685, car.player ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0b0e13';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // The tide's arrival, shouted once per lap.
    if (state.floodBannerMs > 0 && state.floodBanner) {
      ctx.fillStyle = 'rgba(11,61,102,0.92)';
      ctx.font = `800 26px ${FONT}`;
      const w = ctx.measureText(state.floodBanner).width + 48;
      roundRect(ctx, (FIELD.width - w) / 2, 96, w, 48, 12);
      ctx.fill();
      ctx.fillStyle = '#bfe6ff';
      ctx.textAlign = 'center';
      ctx.fillText(state.floodBanner, FIELD.width / 2, 128);
    }

    // Countdown lights.
    if (!state.started && screen === SCREEN_PLAY) {
      const remaining = Math.max(0, Math.ceil(state.countdownMs / 1000));
      ctx.fillStyle = 'rgba(10,14,20,0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      for (let i = 0; i < 3; i += 1) {
        const lit = remaining <= 3 - i;
        ctx.fillStyle = lit ? '#ff3b30' : '#3a4356';
        ctx.beginPath();
        ctx.arc(560 + i * 80, 300, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0b0e13';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.text;
      ctx.font = `800 34px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(remaining > 0 ? String(remaining) : 'GO!', FIELD.width / 2, 400);
      ctx.font = `700 16px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Hold ↑ to launch — the tide waits for no one', FIELD.width / 2, 432);
    }
  }

  function drawTitle(state, bestMs) {
    ctx.fillStyle = 'rgba(8,12,18,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(290, 130, 700, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText('FLOODLINE GP', 640, 210);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText('Three laps round a circuit the tide keeps flooding.', 640, 250);
    ctx.fillStyle = '#bfe6ff';
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText('Lap 1 dry · Lap 2 the hairpin drowns · Lap 3 the straight goes under', 640, 282);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('↑ / W accelerate · ↓ / S brake · ← → steer · SPACE handbrake · P pause', 640, 330);
    ctx.fillText('Orange chevrons are boost pads. Water is slow — spray is fast.', 640, 356);
    // The start button: a real button the mouse can press, not just a key.
    ctx.fillStyle = PALETTE.boost;
    roundRect(ctx, 500, 384, 280, 58, 12);
    ctx.fill();
    ctx.fillStyle = '#1a1206';
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText('▶  START RACE', 640, 422);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(bestMs ? `Best race so far: ${formatTime(bestMs)}` : 'No race yet — set the first time.', 640, 478);
    ctx.fillText('Beat CORAL, PIER and GULL over 3 laps. First past the line wins.', 640, 506);
  }

  function drawResults(state, bestMs) {
    ctx.fillStyle = 'rgba(8,12,18,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const ranked = [...state.cars].sort((a, b) => (a.finishMs ?? Infinity) - (b.finishMs ?? Infinity));
    const playerRank = ranked.findIndex((c) => c.player) + 1;
    panel(340, 110, 600, 470);
    ctx.textAlign = 'center';
    ctx.fillStyle = playerRank === 1 ? PALETTE.gold : PALETTE.text;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(playerRank === 1 ? '🏆 YOU WIN!' : `P${playerRank} — RACE OVER`, 640, 172);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('Floodline GP · 3 laps · the tide took the track, you took the race', 640, 202);
    ctx.textAlign = 'left';
    ctx.font = `700 19px ${FONT}`;
    ranked.forEach((car, i) => {
      const y = 250 + i * 52;
      ctx.fillStyle = car.colour;
      ctx.beginPath();
      ctx.arc(400, y - 6, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0b0e13';
      ctx.font = `800 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(car.number, 400, y - 2);
      ctx.fillStyle = car.player ? PALETTE.text : PALETTE.muted;
      ctx.font = `700 19px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}.  ${car.name}`, 430, y);
      ctx.textAlign = 'right';
      ctx.fillText(formatTime(car.finishMs), 900, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 14px ${FONT}`;
      ctx.fillText(`best lap ${formatTime(car.bestLapMs)}`, 700, y);
    });
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 16px ${FONT}`;
    ctx.textAlign = 'center';
    const player = state.cars.find((c) => c.player);
    ctx.fillText(`Your best lap: ${formatTime(player.bestLapMs)}${bestMs ? `  ·  Best race: ${formatTime(bestMs)}` : ''}`, 640, 480);
    ctx.fillText('Press R or click to race again', 640, 512);
  }

  function draw(state, screen, bestMs, time) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawGrass(time);
    drawTrack();
    drawWater(state, time);
    for (const car of state.cars) drawCar(car, time);
    drawParticles(state);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, bestMs);
      return;
    }
    if (screen === SCREEN_OVER) {
      drawHud(state, screen);
      drawResults(state, bestMs);
      return;
    }
    drawHud(state, screen);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(8,12,18,0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `800 44px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', FIELD.width / 2, 360);
      ctx.font = `600 18px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Press P or Space to carry on', FIELD.width / 2, 396);
    }
  }

  return { draw, resize };
}
