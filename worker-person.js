// Simple person worker: keeps track of its own (x, y),
// increments y by 10 every 1000 ms, and receives world updates.
importScripts("config.js");

let person = {
  id: null,
  x: 0,
  y: 0,
  speed: Math.floor(Math.random() * 3),
  status: PERSON_CONFIG.STATUS.MOVING, // stopped, moving, crashed
  direction: null, // horizontal, vertical
};

let tickHandle = null;
let trafficLightStatus = null; //green, yellow, red
let carsPositions = [];

function startTickingPERSON() {
  if (tickHandle !== null) return;
  tickHandle = setInterval(() => movePERSON(), PERSON_CONFIG.INTERVAL);
}

function movePERSON() {
  const lastStatus = person.status;
  const currentDirection = person.direction === PERSON_CONFIG.DIRECTION.HORIZONTAL ? "x" : "y";

  const puedeAndarApesarDeEstarEnRojoDespues = MAP_CONFIG[currentDirection == "x" ? "WIDTH" : "HEIGHT"] * 40 / 100;
  const puedeAndarApesarDeEstarEnRojoAntes = MAP_CONFIG[currentDirection == "x" ? "WIDTH" : "HEIGHT"] * 35 / 100;

  const puedeAndar =(person[currentDirection] > puedeAndarApesarDeEstarEnRojoDespues) || (person[currentDirection] < puedeAndarApesarDeEstarEnRojoAntes);
  if ((trafficLightStatus === TRAFFIC_CONFIG.STATUS.RED || trafficLightStatus === TRAFFIC_CONFIG.STATUS.YELLOW ) && !puedeAndar) {
    person.status = PERSON_CONFIG.STATUS.STOPPED;
  } else {
    //DETECTOR DE ANTI-COLICIONES
    const currentCarsPositions = carsPositions.filter((c) => c.id !== person.id);

    const otherDirection = currentDirection === "x" ? "y" : "x";

    //Si hay un carro a menos de 50px de distancia a delante de el, debe detenerse
    const someCarNear = currentCarsPositions.some((c) => {
      // Calcular distancia en la dirección de movimiento
      let distanceInMovementDirection;
      
      if (person.direction === PERSON_CONFIG.DIRECTION.HORIZONTAL) {
        // Para carros que se mueven horizontalmente (de izquierda a derecha)
        distanceInMovementDirection = c.x - person.x;
      } else {
        // Para carros que se mueven verticalmente (de arriba hacia abajo)
        distanceInMovementDirection = c.y - person.y;
      }

      // Solo considerar carros que están adelante (distancia positiva y pequeña)
      const isCarAhead = distanceInMovementDirection > 0 && distanceInMovementDirection < 50;

      if (person.direction === c.direction) {
        // Mismo carril: verificar solo si está adelante
        const samePosition = Math.abs(person[otherDirection] - c[otherDirection]) < 20;
        return isCarAhead && samePosition;
      } else {
        // Diferentes direcciones: verificar intersección
        const distanceInOtherDirection = Math.abs(person[otherDirection] - c[otherDirection]);
        const isAtIntersection = distanceInOtherDirection < 30;
        return isCarAhead && isAtIntersection;
      }
    });

    if (someCarNear) {
      person.status = PERSON_CONFIG.STATUS.STOPPED;
    } else {
      person.status = PERSON_CONFIG.STATUS.MOVING;
      person[currentDirection] += person.speed;
    }
  }

  //Validar si el carro ha salido del mapa
  if (person.x > MAP_CONFIG.WIDTH || person.y > MAP_CONFIG.HEIGHT) {
    selfDeletePERSON();
  } else {
    if (lastStatus === person.status && lastStatus === PERSON_CONFIG.STATUS.STOPPED)return;
    postMessage({ type: PERSON_CONFIG.MESSAGE_SEND.UPDATE_POSITION, data: person });
  }
}

function selfDeletePERSON() {
  clearInterval(tickHandle);
  tickHandle = null;
  postMessage({ type: PERSON_CONFIG.MESSAGE_SEND.DELETE, data: person });
}

//-------------------------------- EVENTOS DEL EXTERIOR --------------------------------

onmessage = (event) => {
  const msg = event.data || {};
  const type = msg.type;

  switch (type) {
    case PERSON_CONFIG.MESSAGE_RECEIVE.INIT:
      eventInitPERSON(msg);
      break;
    case PERSON_CONFIG.MESSAGE_RECEIVE.UPDATE_WORLD_INFO:
      eventUpdateWorldInfoPERSON(msg);
      break;
    default:
      console.warn(`Unknown message type: ${type}`);
      break;
  }
};

const eventInitPERSON = (msg) => {
  const d = msg.data || {};
  person.id = d.id;
  person.x = d.x || 0;
  person.y = d.y || 0;
  person.direction = d.direction || null;

  if (!d.direction) {
    console.warn("Direction is required in person");
    throw new Error("Direction is required in person");
  }

  // Send initial position immediately
  postMessage({ type: PERSON_CONFIG.MESSAGE_SEND.UPDATE_POSITION, data: person });
  startTickingPERSON();
  return;
};

const eventUpdateWorldInfoPERSON = (msg) => {
  //Ignoramos la actualizacion de la misma instancia
  if (msg.data.idElementChanged === person.id) return;

  //Actualizamos el mundo
  listenCarsPERSON(msg.data.cars);
  listenTrafficLightPERSON(msg.data.trafficLights);

  return;
};

const listenCarsPERSON = (cars) => {
  carsPositions = Array.isArray(cars) ? cars : [];
}

const listenTrafficLightPERSON = (trafficLights) => {
  trafficLightStatus = trafficLights.find(
    (trafficLight) => trafficLight.id === person.direction
  )?.status;
}
