
var TRAFFIC_CONFIG = {
  TIMEOUT: 5, //segundos
  MESSAGE_SEND: {
    UPDATE_LIGHT: 'update-light'
  },
  MESSAGE_RECEIVE: {
    INIT: 'init'
  },
  TYPE: {
    HORIZONTAL: 'horizontal',
    VERTICAL: 'vertical'
  },
  STATUS: {
    GREEN: 'green',
    YELLOW: 'yellow',
    RED: 'red'
  }
}


var CAR_CONFIG = {
  NUM_CARS: 10,
  INTERVAL: 10, //milisegundos
  MESSAGE_SEND: {
    UPDATE_POSITION: 'update-position',
    DELETE: 'delete'
  },
  MESSAGE_RECEIVE: {
    INIT: 'init',
    UPDATE_WORLD_INFO: 'update-world-info'
  },
  STATUS: {
    MOVING: 'moving',
    STOPPED: 'stopped',
    CRASHED: 'crashed'
  },
  DIRECTION: {
    HORIZONTAL: TRAFFIC_CONFIG.TYPE.HORIZONTAL,
    VERTICAL: TRAFFIC_CONFIG.TYPE.VERTICAL
  }
}



var PERSON_CONFIG = {
  NUM_PEOPLE: 6,
  INTERVAL: 20, //milisegundos
  MESSAGE_SEND: {
    UPDATE_POSITION: 'update-position',
    DELETE: 'delete'
  },
  MESSAGE_RECEIVE: {
    INIT: 'init',
    UPDATE_WORLD_INFO: 'update-world-info'
  },
  STATUS: {
    MOVING: 'moving',
    STOPPED: 'stopped',
    CRASHED: 'crashed'
  },
  DIRECTION: {
    HORIZONTAL: TRAFFIC_CONFIG.TYPE.HORIZONTAL,
    VERTICAL: TRAFFIC_CONFIG.TYPE.VERTICAL
  }
}


var MAP_CONFIG = {
  WIDTH: 800,
  HEIGHT: 800
}