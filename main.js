// Main thread: spawns N car workers, aggregates and displays positions.

const workers = [];
const carStates = new Map();
const trafficLightStates = new Map();
const personStates = new Map();
let renderer = null;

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

function createPerson(id, x, y, direction) {
  const person = new Worker('worker-person.js');
  person.id = id;
  person.onmessage = (event) => {
    const msg = event.data || {};

    switch (msg.type) {
      case PERSON_CONFIG.MESSAGE_SEND.UPDATE_POSITION:
        personUpdatePosition(msg);
        break;
      case PERSON_CONFIG.MESSAGE_SEND.DELETE:
        personDelete(msg);
        break;
      default:
        alert(`Unknown message type: ${msg.type}`);
        break;
    }
    renderWorld();
  };
  person.postMessage({ type: PERSON_CONFIG.MESSAGE_RECEIVE.INIT, data: { id, x, y, direction } });
  return person;
}


function broadcastWorld(idElementChanged) {
  const cars = Array.from(carStates.entries()).map(([id, pos]) => ({ id, ...pos }));
  const trafficLights = Array.from(trafficLightStates.entries()).map(([id, status]) => ({ id, status }));

  for (const w of workers) {
    w.postMessage({ type: CAR_CONFIG.MESSAGE_RECEIVE.UPDATE_WORLD_INFO, data: { idElementChanged, cars, trafficLights, personStates } });
  }
}

//-------------------------------- Eventos recibidos del traffic light --------------------------------

function trafficLightUpdateLight(msg) {
  trafficLightStates.set(msg.data.id, msg.data.status);
  broadcastWorld(msg.data.id);
}

//-------------------------------- Eventos recibidos del car --------------------------------

function personUpdatePosition(msg) {
  personStates.set( msg.data.id, msg.data);
  broadcastWorld(msg.data.id);
}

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

function personDelete(msg) {
  const { id, direction } = msg.data;

  personStates.delete(id);
  const idx = workers.findIndex(w => w.id == id);
  if (idx !== -1) {
    try { workers[idx].terminate(); } catch (e) {}
    workers.splice(idx, 1);
  }

  prepareNewPerson(id, direction)
}

//-------------------------------- Renderizado (delegado a RenderModule) --------------------------------
let canvas = null;

function initRendering() {
  renderer = RenderModule.initRenderer({ carStates, trafficLightStates, personStates });
  renderer.setupCanvas();
  canvas = renderer.getCanvas();
}

function renderWorld() {
  if (renderer) renderer.renderWorld();
}

//-------------------------------- Inicializar programa --------------------------------

async function setup() {
  initRendering();

  //Creando semaforo horizontal
  trafficLightStates.set(TRAFFIC_CONFIG.TYPE.HORIZONTAL, TRAFFIC_CONFIG.STATUS.GREEN)
  pushElementToWorkers(createTrafficLight(TRAFFIC_CONFIG.TYPE.HORIZONTAL, TRAFFIC_CONFIG.STATUS.GREEN))

  //Creando semaforo vertical
  trafficLightStates.set(TRAFFIC_CONFIG.TYPE.VERTICAL, TRAFFIC_CONFIG.STATUS.RED)
  pushElementToWorkers(createTrafficLight(TRAFFIC_CONFIG.TYPE.VERTICAL, TRAFFIC_CONFIG.STATUS.RED))

  //Creando carros
  await Promise.all([
    (async () => {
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
    })(),
    (async () => {
      console.log("Creando personas")
      for (let i = 50; i < PERSON_CONFIG.NUM_PEOPLE + 50; i++) {

        const direction = (i % 2 == 0 ? PERSON_CONFIG.DIRECTION.HORIZONTAL : PERSON_CONFIG.DIRECTION.VERTICAL)
        prepareNewPerson(i, direction)

        //Esperando 1s entre cada persona
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    })(),
  ])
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

function prepareNewPerson(i, direction) {
  let x = 0, y = 0;
  if (direction === PERSON_CONFIG.DIRECTION.HORIZONTAL) {
    y = Math.floor(canvas.height * 40 / 100) 
  } else {
    x = Math.floor(canvas.width * 40 / 100)
  }
  pushElementToWorkers(createPerson(i, x, y, direction))
}



window.addEventListener('DOMContentLoaded', setup);