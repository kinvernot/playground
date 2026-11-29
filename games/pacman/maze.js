'use strict';

const maze = [
  '###############',
  '#.............#',
  '#..###...###..#',
  '#.............#',
  '#.##..#.#..##.#',
  '#.............#',
  '#.##..#.#..##.#',
  '#.............#',
  '#..###...###..#',
  '#.............#',
  '###############',
];

const directions = {
  up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0],
};
const keys = {
  ArrowUp: 'up', KeyW: 'up', ArrowLeft: 'left', KeyA: 'left',
  ArrowDown: 'down', KeyS: 'down', ArrowRight: 'right', KeyD: 'right',
};
const cell = 32;
const tick = 145;
const $ = (id) => document.getElementById(id);
const board = $('board');
const ctx = board.getContext('2d');
const main = document.querySelector('main');
const pauseButton = $('pause');
const startButton = $('start');
const overlay = $('overlay');
const sounds = {
  start: new Audio('audio/pacman_beginning.wav'),
  charge: new Audio('audio/pacman_chomp.wav'),
  crash: new Audio('audio/pacman_death.wav'),
  win: new Audio('audio/pacman_eatghost.wav'),
};
for (const audio of Object.values(sounds)) audio.volume = .35;

let sound = true;
let state = 'ready';
let player, drones, charges, queued, turn, swipe, nextTick;

function reset() {
  player = { x: 7, y: 9, direction: null };
  drones = [
    { x: 1, y: 1, direction: null, color: '#ff8ca3' },
    { x: 13, y: 1, direction: null, color: '#ac9dff' },
  ];
  charges = new Set();
  maze.forEach((row, y) => [...row].forEach((tile, x) => {
    if (tile === '.') charges.add(cellId(x, y));
  }));
  charges.delete(cellId(player.x, player.y));
  $('total').textContent = charges.size;
  $('score').textContent = 0;
  queued = null;
  turn = 0;
  draw();
}

function cellId(x, y) {
  return y * maze[0].length + x;
}

function play(name) {
  if (!sound) return;
  const audio = sounds[name];
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

function move(actor, direction) {
  const [dx, dy] = directions[direction];
  const x = actor.x + dx;
  const y = actor.y + dy;
  if (maze[y]?.[x] !== '.') return false;
  Object.assign(actor, { x, y, direction });
  return true;
}

function openDirections(drone) {
  const options = Object.keys(directions).filter((name) => {
    const [dx, dy] = directions[name];
    return maze[drone.y + dy]?.[drone.x + dx] === '.';
  });
  if (!drone.direction || options.length === 1) return options;
  const [dx, dy] = directions[drone.direction];
  return options.filter((name) => directions[name][0] !== -dx || directions[name][1] !== -dy);
}

function hitDrone() {
  return drones.some(({ x, y }) => x === player.x && y === player.y);
}

function step() {
  if (queued && move(player, queued)) queued = null;
  else if (player.direction) move(player, player.direction);
  if (hitDrone()) {
    endRound(false);
    return;
  }
  if (charges.delete(cellId(player.x, player.y))) {
    $('score').textContent = Number($('total').textContent) - charges.size;
    if (!charges.size) {
      endRound(true);
      return;
    }
    play('charge');
  }
  if (++turn % 2 === 0) {
    for (const drone of drones) {
      const options = openDirections(drone);
      move(drone, options[Math.floor(Math.random() * options.length)]);
    }
    if (hitDrone()) endRound(false);
  }
}

function draw() {
  ctx.fillStyle = '#10263f';
  ctx.fillRect(0, 0, board.width, board.height);
  maze.forEach((row, y) => [...row].forEach((tile, x) => {
    const centerX = x * cell + cell / 2;
    const centerY = y * cell + cell / 2;
    if (tile === '#') {
      ctx.fillStyle = '#295677';
      ctx.beginPath();
      ctx.roundRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4, 6);
      ctx.fill();
    } else if (charges.has(cellId(x, y))) {
      ctx.fillStyle = '#ffd66a';
      ctx.fillRect(centerX - 3, centerY - 3, 6, 6);
    }
  }));
  for (const drone of drones) {
    const x = drone.x * cell;
    const y = drone.y * cell;
    ctx.fillStyle = drone.color;
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 8, 24, 16, 5);
    ctx.fill();
    ctx.fillStyle = '#10263f';
    ctx.fillRect(x + 9, y + 14, 14, 4);
  }
  const x = player.x * cell + cell / 2;
  const y = player.y * cell + cell / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#59ead9';
  ctx.fillRect(-9, -9, 18, 18);
  ctx.fillStyle = '#176c76';
  ctx.fillRect(-4, -4, 8, 8);
  ctx.restore();
}

function showPanel(title, description, action) {
  $('message').textContent = title;
  $('instructions').textContent = description;
  startButton.textContent = action;
  overlay.hidden = false;
  main.inert = true;
  swipe = null;
  startButton.focus();
}

function endRound(won) {
  state = 'ended';
  play(won ? 'win' : 'crash');
  showPanel(
    won ? '¡Carga completa!' : 'Te alcanzó un dron',
    won ? 'Has recogido todas las cargas.' : 'Vuelve a intentarlo y cambia de ruta al acercarte a los drones.',
    'Volver a jugar',
  );
}

function start() {
  if (state !== 'paused') {
    reset();
    play('start');
  }
  state = 'playing';
  nextTick = performance.now() + tick;
  overlay.hidden = true;
  main.inert = false;
  pauseButton.disabled = false;
  pauseButton.focus({ preventScroll: true });
}

function pause() {
  if (state !== 'playing') return;
  state = 'paused';
  showPanel('En pausa', 'Continúa cuando quieras.', 'Continuar');
}

function steer(direction) {
  if (state === 'playing') queued = direction;
}

startButton.addEventListener('click', start);
pauseButton.addEventListener('click', pause);
$('sound').addEventListener('click', (event) => {
  sound = !sound;
  event.currentTarget.setAttribute('aria-pressed', String(sound));
  if (!sound) Object.values(sounds).forEach((audio) => audio.pause());
});

window.addEventListener('keydown', (event) => {
  if (keys[event.code] && state === 'playing') {
    event.preventDefault();
    if (!event.repeat) steer(keys[event.code]);
  } else if (event.code === 'Escape' && !event.repeat) {
    if (state === 'paused') start();
    else pause();
  }
});
document.querySelectorAll('[data-direction]').forEach((button) => {
  button.addEventListener('pointerdown', (event) => {
    if (event.button === 0) steer(button.dataset.direction);
  });
  button.addEventListener('click', (event) => {
    if (event.detail === 0) steer(button.dataset.direction);
  });
});
board.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  swipe = { x: event.clientX, y: event.clientY };
  board.setPointerCapture(event.pointerId);
});
board.addEventListener('pointermove', (event) => {
  if (!event.isPrimary || !swipe) return;
  const dx = event.clientX - swipe.x;
  const dy = event.clientY - swipe.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
  steer(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'));
  swipe = { x: event.clientX, y: event.clientY };
});
board.addEventListener('lostpointercapture', () => { swipe = null; });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

function frame(now) {
  if (state === 'playing' && now >= nextTick) {
    nextTick = now + tick;
    if (queued || player.direction) step();
    draw();
  }
  requestAnimationFrame(frame);
}

reset();
startButton.focus();
requestAnimationFrame(frame);
