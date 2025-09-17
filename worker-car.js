// Simple car worker: keeps track of its own (x, y),
// increments y by 10 every 1000 ms, and receives world updates.
importScripts("config.js");

let car = {
  id: null,
  x: 0,
  y: 0,
  speed: Math.floor(Math.random() * 6) + 1,
  status: CAR_CONFIG.STATUS.MOVING, // stopped, moving, crashed
  direction: null, // horizontal, vertical
};

let tickHandle = null;
let trafficLightStatus = null; //green, yellow, red
let carsPositions = [];
let peoplePositions = [];

function startTicking() {
  if (tickHandle !== null) return;
  tickHandle = setInterval(() => move(), CAR_CONFIG.INTERVAL);
}

function move() {
  const lastStatus = car.status;
  const currentDirection = car.direction === CAR_CONFIG.DIRECTION.HORIZONTAL ? "x" : "y";

  const puedeAndarApesarDeEstarEnRojoDespues = MAP_CONFIG[currentDirection == "x" ? "WIDTH" : "HEIGHT"] * 40 / 100;
  const puedeAndarApesarDeEstarEnRojoAntes = MAP_CONFIG[currentDirection == "x" ? "WIDTH" : "HEIGHT"] * 35 / 100;

  const puedeAndar =(car[currentDirection] > puedeAndarApesarDeEstarEnRojoDespues) || (car[currentDirection] < puedeAndarApesarDeEstarEnRojoAntes);
  if (trafficLightStatus === TRAFFIC_CONFIG.STATUS.RED && !puedeAndar) {
    car.status = CAR_CONFIG.STATUS.STOPPED;
  } else {
    //DETECTOR DE ANTI-COLICIONES
    const currentCarsPositions = [...peoplePositions, ...carsPositions].filter((c) => c.id !== car.id);

    const otherDirection = currentDirection === "x" ? "y" : "x";

    //Si hay un carro a menos de 50px de distancia a delante de el, debe detenerse
    const someCarNear = currentCarsPositions.some((c) => {
      // Calcular distancia en la dirección de movimiento
      let distanceInMovementDirection;
      
      if (car.direction === CAR_CONFIG.DIRECTION.HORIZONTAL) {
        // Para carros que se mueven horizontalmente (de izquierda a derecha)
        distanceInMovementDirection = c.x - car.x;
      } else {
        // Para carros que se mueven verticalmente (de arriba hacia abajo)
        distanceInMovementDirection = c.y - car.y;
      }

      // Solo considerar carros que están adelante (distancia positiva y pequeña)
      const isCarAhead = distanceInMovementDirection > 0 && distanceInMovementDirection < 50;

      if (car.direction === c.direction) {
        // Mismo carril: verificar solo si está adelante
        const samePosition = Math.abs(car[otherDirection] - c[otherDirection]) < 20;
        return isCarAhead && samePosition;
      } else {
        // Diferentes direcciones: verificar intersección
        const distanceInOtherDirection = Math.abs(car[otherDirection] - c[otherDirection]);
        const isAtIntersection = distanceInOtherDirection < 30;
        return isCarAhead && isAtIntersection;
      }
    });

    if (someCarNear) {
      car.status = CAR_CONFIG.STATUS.STOPPED;
    } else {
      car.status = CAR_CONFIG.STATUS.MOVING;
      car[currentDirection] += car.speed;
    }
  }

  //Validar si el carro ha salido del mapa
  if (car.x > MAP_CONFIG.WIDTH || car.y > MAP_CONFIG.HEIGHT) {
    selfDelete();
  } else {
    if (lastStatus === car.status && lastStatus === CAR_CONFIG.STATUS.STOPPED)return;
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
    console.warn("Direction is required in car");
    throw new Error("Direction is required in car");
  }

  // Send initial position immediately
  postMessage({ type: CAR_CONFIG.MESSAGE_SEND.UPDATE_POSITION, data: car });
  startTicking();
  return;
};

const eventUpdateWorldInfo = (msg) => {
  //Ignoramos la actualizacion de la misma instancia
  if (msg.data.idElementChanged === car.id) return;

  //Actualizamos el mundo
  listenCars(msg.data.cars);
  listenTrafficLight(msg.data.trafficLights);
  listenPerson(msg.data.personStates);

  return;
};

const listenCars = (cars) => {
  carsPositions = Array.isArray(cars) ? cars : [];
}

const listenTrafficLight = (trafficLights) => {
  trafficLightStatus = trafficLights.find(
    (trafficLight) => trafficLight.id === car.direction
  )?.status;
}

const listenPerson = (personStates) => {
  peoplePositions = [...personStates]
}