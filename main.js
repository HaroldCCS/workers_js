// Main thread: spawns N car workers, aggregates and displays positions.

const NUM_CARS = 10;
const workers = [];
const carStates = new Map();
const trafficLightStates = new Map();

function createTrafficLight(id, status) {
  const traffic_light = new Worker('worker-traffic-light.js');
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
  const { id } = msg.data;

  carStates.delete(id);
  workers.find(w => w.id == id).terminate();

  workers = workers.filter(w => w.id !== id);
}

//-------------------------------- Renderizado de objetos --------------------------------
function renderWorld() {
  const list = document.getElementById('cars');
  if (!list) return;
  list.innerHTML = '';

  renderCars(list);

  const listTrafficLights = document.getElementById('traffic-lights');
  if (!listTrafficLights) return;
  listTrafficLights.innerHTML = '';
  renderTrafficLights(listTrafficLights);
}

function renderCars(list) {
  for (const [id, pos] of Array.from(carStates.entries())) {
    const li = document.createElement('li');
    console.log({pos})
    li.textContent = `Car ${id}: x=${pos.x}, y=${pos.y} status=${pos.status}`;
    list.appendChild(li);
  }
}

function renderTrafficLights(list) {
  for (const [id, status] of Array.from(trafficLightStates.entries())) {
    const li = document.createElement('li');
    li.textContent = `Traffic Light ${id}: status=${status}`;
    list.appendChild(li);
  }
}

//-------------------------------- Inicializar programa --------------------------------

async function setup() {

  //Creando semaforo horizontal
  trafficLightStates.set(TRAFFIC_CONFIG.TYPE.HORIZONTAL, TRAFFIC_CONFIG.STATUS.GREEN)
  workers.push(createTrafficLight(TRAFFIC_CONFIG.TYPE.HORIZONTAL, TRAFFIC_CONFIG.STATUS.GREEN))

  //Creando semaforo vertical
  trafficLightStates.set(TRAFFIC_CONFIG.TYPE.VERTICAL, TRAFFIC_CONFIG.STATUS.RED)
  workers.push(createTrafficLight(TRAFFIC_CONFIG.TYPE.VERTICAL, TRAFFIC_CONFIG.STATUS.RED))

  //Creando carros
  for (let i = 0; i < NUM_CARS; i++) {

    //Posicion inicial de cada carro
    const y = 0, x = i * 10;
    carStates.set(i, { x, y });
    workers.push(createCar(i, x, y, (i % 2 == 0 ? CAR_CONFIG.DIRECTION.HORIZONTAL : CAR_CONFIG.DIRECTION.VERTICAL)));

    //Esperando 1s entre cada carro
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
}


window.addEventListener('DOMContentLoaded', setup);