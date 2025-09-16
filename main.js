// Main thread: spawns N car workers, aggregates and displays positions.

const workers = [];
const carStates = new Map();
const trafficLightStates = new Map();

function createTrafficLight(id, status) {
  const traffic_light = new Worker('worker-traffic-light.js');
  traffic_light.id = id;
  traffic_light.onmessage = (event) => {
    const msg = event.data || {};

    switch (msg.type) {
      case TRAFFIC_CONFIG.MESSAGE_SEND.UPDATE_LIGHT:
        trafficLightUpdateLight(msg);
        break;
      default:
        alert(`Unknown message type: ${msg.type}`);
        break;
    }
    renderWorld();
  };
  traffic_light.postMessage({ type: TRAFFIC_CONFIG.MESSAGE_RECEIVE.INIT, data: { id, status} });
  return traffic_light;
}

function createCar(id, x, y, direction) {
  const car = new Worker('worker-car.js');
  car.id = id;
  car.onmessage = (event) => {
    const msg = event.data || {};

    switch (msg.type) {
      case CAR_CONFIG.MESSAGE_SEND.UPDATE_POSITION:
        carUpdatePosition(msg);
        break;
      case CAR_CONFIG.MESSAGE_SEND.DELETE:
        carDelete(msg);
        break;
      default:
        alert(`Unknown message type: ${msg.type}`);
        break;
    }
    renderWorld();
  };
  car.postMessage({ type: CAR_CONFIG.MESSAGE_RECEIVE.INIT, data: { id, x, y, direction } });
  return car;
}

function broadcastWorld(idElementChanged) {
  const cars = Array.from(carStates.entries()).map(([id, pos]) => ({ id, ...pos }));
  const trafficLights = Array.from(trafficLightStates.entries()).map(([id, status]) => ({ id, status }));

  for (const w of workers) {
    w.postMessage({ type: CAR_CONFIG.MESSAGE_RECEIVE.UPDATE_WORLD_INFO, data: { idElementChanged, cars, trafficLights } });
  }
}

//-------------------------------- Eventos recibidos del traffic light --------------------------------

function trafficLightUpdateLight(msg) {
  trafficLightStates.set(msg.data.id, msg.data.status);
  broadcastWorld(msg.data.id);
}

//-------------------------------- Eventos recibidos del car --------------------------------

function carUpdatePosition(msg) {
  carStates.set( msg.data.id, msg.data);
  broadcastWorld(msg.data.id);
}

function carDelete(msg) {
  const { id, direction, x, y } = msg.data;

  carStates.delete(id);
  const idx = workers.findIndex(w => w.id == id);
  if (idx !== -1) {
    try { workers[idx].terminate(); } catch (e) {}
    workers.splice(idx, 1);
  }

  prepareNewCar(id, direction, null, direction == CAR_CONFIG.DIRECTION.HORIZONTAL ? y : x)
}

//-------------------------------- Renderizado de objetos --------------------------------
//-------------------------------- Canvas & Rendering --------------------------------
let canvas = null;
let ctx = null;

const COLORS = {
  road: '#555555',
  background: '#e9ecef',
  carMoving: '#1976d2',
  carStopped: '#6c757d',
  carCrashed: '#d32f2f',
  green: '#00c853',
  yellow: '#ffd600',
  red: '#d50000',
  pedGreen: '#00c853',
  pedRed: '#d50000',
  lightBox: '#222222'
};

function setupCanvas() {
  canvas = document.getElementById('map');
  if (!canvas) return;
  const w = (MAP_CONFIG && MAP_CONFIG.WIDTH) || 800;
  const h = (MAP_CONFIG && MAP_CONFIG.HEIGHT) || 800;
  canvas.width = w;
  canvas.height = h;
  ctx = canvas.getContext('2d');
}

function renderWorld() {
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  // Background
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, w, h);

  // Roads (simple cross)
  const roadWidth = Math.floor(Math.min(w, h) * 0.2);
  ctx.fillStyle = COLORS.road;
  // Horizontal road
  ctx.fillRect(0, Math.floor(h / 2 - roadWidth / 2), w, roadWidth);
  // Vertical road
  ctx.fillRect(Math.floor(w / 2 - roadWidth / 2), 0, roadWidth, h);

  // Draw cars
  renderCars();

  // Draw traffic lights (vehicular + pedestrian)
  renderTrafficLights();
}

function renderCars() {
  for (const [id, pos] of Array.from(carStates.entries())) {
    if (!pos) continue;
    const status = pos.status || CAR_CONFIG.STATUS.MOVING;
    const direction = pos.direction || CAR_CONFIG.DIRECTION.VERTICAL;

    const color = status === CAR_CONFIG.STATUS.CRASHED
      ? COLORS.carCrashed
      : status === CAR_CONFIG.STATUS.STOPPED
        ? COLORS.carStopped
        : COLORS.carMoving;

    ctx.save();
    ctx.fillStyle = color;

    const carLength = 30;
    const carWidth = 14;

    if (direction === CAR_CONFIG.DIRECTION.HORIZONTAL) {
      // Oriented horizontally around (x, y)
      ctx.fillRect(Math.floor(pos.x - carLength / 2), Math.floor(pos.y - carWidth / 2), carLength, carWidth);
    } else {
      // Oriented vertically around (x, y)
      ctx.fillRect(Math.floor(pos.x - carWidth / 2), Math.floor(pos.y - carLength / 2), carWidth, carLength);
    }

    ctx.restore();
  }
}

function lightColorFor(status) {
  switch (status) {
    case TRAFFIC_CONFIG.STATUS.GREEN: return COLORS.green;
    case TRAFFIC_CONFIG.STATUS.YELLOW: return COLORS.yellow;
    case TRAFFIC_CONFIG.STATUS.RED: return COLORS.red;
    default: return COLORS.red;
  }
}

function pedestrianStatusFromVehicle(status) {
  // Walk only when vehicles are red; otherwise Don't Walk
  return status === TRAFFIC_CONFIG.STATUS.RED ? 'walk' : 'stop';
}

function renderTrafficLights() {
  const w = canvas.width;
  const h = canvas.height;
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);

  const offsets = {
    horizontal: { x: cx - 60, y: cy },
    vertical: { x: cx, y: cy - 60 }
  };

  for (const [id, status] of Array.from(trafficLightStates.entries())) {
    const p = offsets[id] || { x: cx, y: cy };
    drawTrafficLight(p.x, p.y, status);
    drawPedestrianLight(p.x + 22, p.y + 22, pedestrianStatusFromVehicle(status));
  }
}

function drawTrafficLight(x, y, status) {
  ctx.save();
  ctx.translate(Math.floor(x), Math.floor(y));
  // Housing
  ctx.fillStyle = COLORS.lightBox;
  ctx.fillRect(-12, -24, 24, 48);
  // Light
  ctx.beginPath();
  ctx.fillStyle = lightColorFor(status);
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPedestrianLight(x, y, state) {
  ctx.save();
  ctx.translate(Math.floor(x), Math.floor(y));
  ctx.fillStyle = COLORS.lightBox;
  ctx.fillRect(-8, -12, 16, 24);
  ctx.fillStyle = state === 'walk' ? COLORS.pedGreen : COLORS.pedRed;
  ctx.fillRect(-4, -8, 8, 16);
  ctx.restore();
}

//-------------------------------- Inicializar programa --------------------------------

async function setup() {
  setupCanvas();

  //Creando semaforo horizontal
  trafficLightStates.set(TRAFFIC_CONFIG.TYPE.HORIZONTAL, TRAFFIC_CONFIG.STATUS.GREEN)
  pushElementToWorkers(createTrafficLight(TRAFFIC_CONFIG.TYPE.HORIZONTAL, TRAFFIC_CONFIG.STATUS.GREEN))

  //Creando semaforo vertical
  trafficLightStates.set(TRAFFIC_CONFIG.TYPE.VERTICAL, TRAFFIC_CONFIG.STATUS.RED)
  pushElementToWorkers(createTrafficLight(TRAFFIC_CONFIG.TYPE.VERTICAL, TRAFFIC_CONFIG.STATUS.RED))

  //Creando carros
  let lastUp = true;
  let lastRight = true;
  for (let i = 0; i < CAR_CONFIG.NUM_CARS; i++) {

    const direction = (i % 2 == 0 ? CAR_CONFIG.DIRECTION.HORIZONTAL : CAR_CONFIG.DIRECTION.VERTICAL)
    prepareNewCar(i, direction, direction == CAR_CONFIG.DIRECTION.HORIZONTAL ? (lastUp ? "up" : "down") : (lastRight ? "right" : "left"))

    if (direction == CAR_CONFIG.DIRECTION.HORIZONTAL) {
      lastUp = !lastUp;
    } else {
      lastRight = !lastRight;
    }

    //Esperando 1s entre cada carro
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
}

function pushElementToWorkers(element) {
  workers.push(element);
}

function prepareNewCar(i, direction, position, lastPosition = 0 /* up, down, left, right */) {
  let x = 0, y = 0;
  if (direction === CAR_CONFIG.DIRECTION.HORIZONTAL) {
    y = lastPosition ? lastPosition : Math.floor(canvas.height / 2) - (position == "up" ? -25 : position == "down" ? 25 : 0);
  } else {
    x = lastPosition ? lastPosition : Math.floor(canvas.width / 2) - (position == "left" ? -25 : position == "right" ? 25 : 0);
  }
  
  pushElementToWorkers(createCar(i, x, y, direction))
}


window.addEventListener('DOMContentLoaded', setup);