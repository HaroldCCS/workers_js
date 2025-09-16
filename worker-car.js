// Simple car worker: keeps track of its own (x, y),
// increments y by 10 every 1000 ms, and receives world updates.
importScripts('config.js');

let car = {
  id: null,
  x: 0,
  y: 0,
  speed: Math.floor(Math.random() * 6) + 5,
  status: CAR_CONFIG.STATUS.MOVING, // stopped, moving, crashed
  direction: null // horizontal, vertical
};

let tickHandle = null;
let trafficLightStatus= null; //green, yellow, red
let carsPositions = [];

function startTicking() {
  if (tickHandle !== null) return;
  tickHandle = setInterval(() => move(), 50);
}

function move() {
  if (trafficLightStatus === TRAFFIC_CONFIG.STATUS.RED) {
    car.status = CAR_CONFIG.STATUS.STOPPED;
  } else {
    car.status = CAR_CONFIG.STATUS.MOVING;
    car[car.direction === CAR_CONFIG.DIRECTION.HORIZONTAL ? 'x' : 'y'] += car.speed;
  }

  //Validar si el carro ha salido del mapa
  if (car.x > MAP_CONFIG.WIDTH || car.y > MAP_CONFIG.HEIGHT) {
    selfDelete();
  } else {
    postMessage({ type: CAR_CONFIG.MESSAGE_SEND.UPDATE_POSITION, data: car });
  }
}

function selfDelete() {
  clearInterval(tickHandle);
  tickHandle = null;
  postMessage({ type: CAR_CONFIG.MESSAGE_SEND.DELETE, data: car });
}


//-------------------------------- EVENTOS DEL EXTERIOR --------------------------------

onmessage = (event) => {
  const msg = event.data || {};
  const type = msg.type;

  switch (type) {
    case CAR_CONFIG.MESSAGE_RECEIVE.INIT:
      eventInit(msg);
      break;
    case CAR_CONFIG.MESSAGE_RECEIVE.UPDATE_WORLD_INFO:
      eventUpdateWorldInfo(msg);
      break;
    default:
      console.warn(`Unknown message type: ${type}`);
      break;
  }
};

const eventInit = (msg) => {
  const d = msg.data || {};
  car.id = d.id;
  car.x = d.x || 0;
  car.y = d.y || 0;
  car.direction = d.direction || null;

  if (!d.direction) {
    console.warn('Direction is required in car');
    throw new Error('Direction is required in car');
  }

  // Send initial position immediately
  postMessage({ type: CAR_CONFIG.MESSAGE_SEND.UPDATE_POSITION, data: car });
  startTicking();
  return;
}

const eventUpdateWorldInfo = (msg) => {
  //Ignoramos la actualizacion de la misma instancia
  if (msg.data.idElementChanged === car.id) return;

  const { cars, trafficLights } = msg.data;

  //Actualizamos el mundo
  carsPositions = Array.isArray(cars) ? cars : [];
  trafficLightStatus = trafficLights.find(trafficLight => trafficLight.id === car.direction)?.status;

  return;
}
