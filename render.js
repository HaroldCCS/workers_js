// Canvas rendering module: draws map, roads, cars and lights.
// Keeps proportions identical to previous rendering while improving style.

// Public API
// - initRenderer({ carStates, trafficLightStates }) -> { setupCanvas, renderWorld, getCanvas, getCtx }

(function(global) {
  const COLORS = {
    road: '#4a4a4a',
    roadEdge: '#2f2f2f',
    backgroundTop: '#b3e5fc',
    backgroundBottom: '#e0f7fa',
    laneDash: '#f7f7f7',
    carMoving: '#1976d2',
    carStopped: '#6c757d',
    carCrashed: '#d32f2f',
    green: '#00c853',
    yellow: '#ffd600',
    red: '#d50000',
    pedGreen: '#00c853',
    pedRed: '#d50000',
    lightBox: '#222222',
    lightPost: '#444',
    shadow: 'rgba(0,0,0,0.15)'
  };

  let canvas = null;
  let ctx = null;
  let carStatesRef = null;
  let trafficLightStatesRef = null;
  let personStatesRef = null;

  function setupCanvas() {
    canvas = document.getElementById('map');
    if (!canvas) return;
    const w = (MAP_CONFIG && MAP_CONFIG.WIDTH) || 800;
    const h = (MAP_CONFIG && MAP_CONFIG.HEIGHT) || 800;
    canvas.width = w;
    canvas.height = h;
    ctx = canvas.getContext('2d');
  }

  function drawBackground() {
    const w = canvas.width;
    const h = canvas.height;
    const grd = ctx.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, COLORS.backgroundTop);
    grd.addColorStop(1, COLORS.backgroundBottom);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);
  }

  function drawRoads() {
    const w = canvas.width;
    const h = canvas.height;
    const roadWidth = Math.floor(Math.min(w, h) * 0.2); // identical proportion

    // Road shadows
    ctx.fillStyle = COLORS.shadow;
    ctx.fillRect(4, Math.floor(h / 2 - roadWidth / 2) + 4, w - 8, roadWidth);
    ctx.fillRect(Math.floor(w / 2 - roadWidth / 2) + 4, 4, roadWidth, h - 8);

    // Main road bodies
    ctx.fillStyle = COLORS.road;
    ctx.fillRect(0, Math.floor(h / 2 - roadWidth / 2), w, roadWidth);
    ctx.fillRect(Math.floor(w / 2 - roadWidth / 2), 0, roadWidth, h);

    // Road edges (subtle)
    ctx.fillStyle = COLORS.roadEdge;
    ctx.fillRect(0, Math.floor(h / 2 - roadWidth / 2), w, 3);
    ctx.fillRect(0, Math.floor(h / 2 + roadWidth / 2) - 3, w, 3);
    ctx.fillRect(Math.floor(w / 2 - roadWidth / 2), 0, 3, h);
    ctx.fillRect(Math.floor(w / 2 + roadWidth / 2) - 3, 0, 3, h);

    // Lane dashes on both roads
    ctx.strokeStyle = COLORS.laneDash;
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    // Horizontal dash line at center
    const hy = Math.floor(h / 2);
    ctx.beginPath();
    ctx.moveTo(0, hy);
    ctx.lineTo(w, hy);
    ctx.stroke();
    // Vertical dash line at center
    const vx = Math.floor(w / 2);
    ctx.beginPath();
    ctx.moveTo(vx, 0);
    ctx.lineTo(vx, h);
    ctx.stroke();
    ctx.setLineDash([]);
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
    return status === TRAFFIC_CONFIG.STATUS.RED ? 'walk' : 'stop';
  }

  function renderCars() {
    for (const [id, pos] of Array.from(carStatesRef.entries())) {
      if (!pos) continue;
      const status = pos.status || CAR_CONFIG.STATUS.MOVING;
      const direction = pos.direction || CAR_CONFIG.DIRECTION.VERTICAL;

      const color = status === CAR_CONFIG.STATUS.CRASHED
        ? COLORS.carCrashed
        : status === CAR_CONFIG.STATUS.STOPPED
          ? COLORS.carStopped
          : COLORS.carMoving;

      ctx.save();
      // car shadow
      ctx.fillStyle = COLORS.shadow;
      const carLength = 30; // identical size to previous
      const carWidth = 14;
      if (direction === CAR_CONFIG.DIRECTION.HORIZONTAL) {
        ctx.fillRect(Math.floor(pos.x - carLength / 2) + 2, Math.floor(pos.y - carWidth / 2) + 2, carLength, carWidth);
      } else {
        ctx.fillRect(Math.floor(pos.x - carWidth / 2) + 2, Math.floor(pos.y - carLength / 2) + 2, carWidth, carLength);
      }

      // car body
      ctx.fillStyle = color;
      if (direction === CAR_CONFIG.DIRECTION.HORIZONTAL) {
        ctx.fillRect(Math.floor(pos.x - carLength / 2), Math.floor(pos.y - carWidth / 2), carLength, carWidth);
        // windshield highlight
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(Math.floor(pos.x - carLength / 2) + 3, Math.floor(pos.y - carWidth / 2) + 2, 6, carWidth - 4);
      } else {
        ctx.fillRect(Math.floor(pos.x - carWidth / 2), Math.floor(pos.y - carLength / 2), carWidth, carLength);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(Math.floor(pos.x - carWidth / 2) + 2, Math.floor(pos.y - carLength / 2) + 3, carWidth - 4, 6);
      }

      ctx.restore();
    }
  }

  function personColorFor(status) {
    switch (status) {
      case PERSON_CONFIG.STATUS.MOVING: return '#2e7d32';
      case PERSON_CONFIG.STATUS.STOPPED: return '#8d6e63';
      case PERSON_CONFIG.STATUS.CRASHED: return '#ad1457';
      default: return '#2e7d32';
    }
  }

  function renderPeople() {
    if (!personStatesRef) return;
    for (const [id, pos] of Array.from(personStatesRef.entries())) {
      if (!pos) continue;
      const color = personColorFor(pos.status);
      const headR = 4;
      const bodyW = 6;
      const bodyH = 12;

      // shadow
      ctx.save();
      ctx.fillStyle = COLORS.shadow;
      ctx.beginPath();
      ctx.ellipse(Math.floor(pos.x) + 2, Math.floor(pos.y) + 6, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // body
      ctx.fillStyle = color;
      ctx.fillRect(Math.floor(pos.x - bodyW / 2), Math.floor(pos.y - bodyH / 2), bodyW, bodyH);
      // head
      ctx.beginPath();
      ctx.arc(Math.floor(pos.x), Math.floor(pos.y - bodyH / 2) - headR, headR, 0, Math.PI * 2);
      ctx.fill();
      // small highlight
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(Math.floor(pos.x - bodyW / 2) + 1, Math.floor(pos.y - bodyH / 2) + 2, 2, bodyH - 4);
      ctx.restore();
    }
  }

  function drawTrafficLight(x, y, status) {
    ctx.save();
    ctx.translate(Math.floor(x), Math.floor(y));
    // post
    ctx.fillStyle = COLORS.lightPost;
    ctx.fillRect(-2, -30, 4, 30);
    // box
    ctx.fillStyle = COLORS.lightBox;
    ctx.fillRect(-12, -48, 24, 36);
    // light
    ctx.beginPath();
    ctx.fillStyle = lightColorFor(status);
    ctx.arc(0, -30, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPedestrianLight(x, y, state) {
    ctx.save();
    ctx.translate(Math.floor(x), Math.floor(y));
    ctx.fillStyle = COLORS.lightPost;
    ctx.fillRect(-2, -20, 4, 20);
    ctx.fillStyle = COLORS.lightBox;
    ctx.fillRect(-8, -20, 16, 16);
    ctx.fillStyle = state === 'walk' ? COLORS.pedGreen : COLORS.pedRed;
    ctx.fillRect(-4, -16, 8, 8);
    ctx.restore();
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

    for (const [id, status] of Array.from(trafficLightStatesRef.entries())) {
      const p = offsets[id] || { x: cx, y: cy };
      drawTrafficLight(p.x, p.y, status);
      drawPedestrianLight(p.x + 22, p.y + 22, pedestrianStatusFromVehicle(status));
    }
  }

  function renderWorld() {
    if (!ctx) return;
    drawBackground();
    drawRoads();
    renderCars();
    renderPeople();
    renderTrafficLights();
  }

  function initRenderer({ carStates, trafficLightStates, personStates }) {
    carStatesRef = carStates;
    trafficLightStatesRef = trafficLightStates;
    personStatesRef = personStates;
    return { setupCanvas, renderWorld, getCanvas: () => canvas, getCtx: () => ctx };
  }

  global.RenderModule = { initRenderer };
})(window);


