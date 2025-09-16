// Simple trafficLight worker
importScripts('config.js');

let trafficLight = {
  id: null, //vertical , horizontal
  status: null // green, yellow, red
};

const TRAFFIC_TIMEOUT = 5

let tickHandle = null;

function startTicking() {
  if (tickHandle !== null) return;
  changeLightCiclic(logicChangeLight(trafficLight.status))
}

const logicChangeLight = (status) => status == TRAFFIC_CONFIG.STATUS.GREEN ? TRAFFIC_CONFIG.STATUS.RED : TRAFFIC_CONFIG.STATUS.GREEN;

const changeLight = (status) => {
  trafficLight.status = status;
  postMessage({ type: TRAFFIC_CONFIG.MESSAGE_SEND.UPDATE_LIGHT, data: trafficLight });
}

function changeLightCiclic(status) {
  //Un segundo antes de cambiar de estado, poner amarillo
  setTimeout(() => {
    changeLight(TRAFFIC_CONFIG.STATUS.YELLOW)
  }, (TRAFFIC_TIMEOUT - 0.5) * 1000);

  setTimeout(() => {
    changeLight(status)
    changeLightCiclic(logicChangeLight(status))
  }, TRAFFIC_TIMEOUT * 1000);
}

//-------------------------------- EVENTOS DEL EXTERIOR --------------------------------

onmessage = (event) => {
  const msg = event.data || {};
  const type = msg.type;

  switch (type) {
    case TRAFFIC_CONFIG.MESSAGE_RECEIVE.INIT:
      eventInit(msg);
      break;
  }
};

const eventInit = (msg) => {
  const d = msg.data || {};
  trafficLight.id = d.id;
  trafficLight.status = d.status;

  // Send initial state immediately
  postMessage({ type: TRAFFIC_CONFIG.MESSAGE_SEND.UPDATE_LIGHT, data: trafficLight });
  startTicking();
  return;
}
