// Simple trafficLight worker: keeps track of its own (x, y),
// increments y by 10 every 1000 ms, and receives world updates.

let trafficLight = {
  id: null, //vertical , horizontal
  status: null // green, yellow, red
};

const TRAFFIC_TIMEOUT = 12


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
  }, (TRAFFIC_TIMEOUT - 1) * 1000);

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

  // Send initial position immediately
  postMessage({ type: UPDATE_LIGHT, data: trafficLight });
  startTicking();
  return;
}
