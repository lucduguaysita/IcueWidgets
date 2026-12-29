
var MIN = 20, MAX = 110, SWEEP = 240, PARK = 14.4;
var NS = "http://www.w3.org/2000/svg";
var DRUM_H = 58;
var MAIN_COLS = [198, 240, 282];   // hundreds, tens, units
var svg = document.getElementById("gauge");
var strips = [];
var shown = PARK, target = PARK, fault = true, frame = 0, lastTime = 0;

function el(name, attrs, parent, text) {
  var n = document.createElementNS(NS, name);
  Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
  if (text !== undefined) { n.textContent = text; }
  parent.appendChild(n);
  return n;
}
function byId(id) { return document.getElementById(id); }
function angle(t) { return -SWEEP / 2 + (t - MIN) / (MAX - MIN) * SWEEP; }
function polar(t, r) {
  var a = angle(t) * Math.PI / 180;
  return [240 + r * Math.sin(a), 240 - r * Math.cos(a)];
}

/* iCUE may inject properties as globals or as sandbox variables: check both. */
function prop(name, fallback) {
  var v = window[name];
  if (v === undefined) {
    try { v = Function("return typeof " + name + " !== 'undefined' ? " + name + " : undefined")(); } catch (e) { v = undefined; }
  }
  return v === undefined || v === null || v === "" ? fallback : v;
}
function limits() {
  var c = Number(prop("cautionTemp", 90));
  return { caution: c, warning: Math.max(Number(prop("warningTemp", 100)), c + 1) };
}

/* ---- Dial ---- */
function drawArcs() {
  var g = byId("arcs"), l = limits();
  g.textContent = "";
  [[MIN, l.caution, "#1fa34a"], [l.caution, l.warning, "#ffb000"], [l.warning, MAX, "#d9231e"]].forEach(function (s) {
    var a = polar(s[0], 226), b = polar(s[1], 226), large = angle(s[1]) - angle(s[0]) > 180 ? 1 : 0;
    el("path", { d: "M" + a + " A226 226 0 " + large + " 1 " + b, fill: "none", stroke: s[2], "stroke-width": 14 }, g);
  });
}
function drawStatic() {
  var g = byId("ticks"), t, a, b, p, major, mid;
  for (t = MIN; t <= MAX; t += 2.5) {
    major = t % 10 === 0; mid = t % 5 === 0;
    a = polar(t, 217); b = polar(t, major ? 190 : mid ? 197 : 205);
    el("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: "#f4f1e6", "stroke-width": major ? 6 : mid ? 4 : 2 }, g);
    if (t % 20 === 0) {
      p = polar(t, t >= 100 ? 150 : 160);
      el("text", { x: p[0], y: p[1] + 14, "class": "dialnum" }, g, String(t));
    }
  }
  MAIN_COLS.forEach(function (x) {
    var s = el("g", {}, byId("drums")), i;
    for (i = 0; i <= 10; i += 1) { if (x !== MAIN_COLS[0] || i > 0) { el("text", { x: x, y: 340 + i * DRUM_H }, s, String(i % 10)); } }
    strips.push(s);
  });
}
function paint() {
  var v = Math.max(0, Math.min(199, shown));
  var units = v % 10;
  var tens = Math.floor(v / 10) % 10 + Math.max(0, units - 9);
  var hundreds = Math.floor(v / 100) + Math.max(0, tens - 9);
  var pointer = Math.max(PARK, Math.min(MAX + 1.5, shown));
  [hundreds, tens, units].forEach(function (d, i) {
    strips[i].setAttribute("transform", "translate(0 " + (-d * DRUM_H).toFixed(2) + ")");
  });
  byId("needle").setAttribute("transform", "rotate(" + angle(pointer).toFixed(3) + " 240 240)");
}
function tick(now) {
  var dt = now - lastTime;
  frame = 0;
  if (dt >= 32) {                     // the LCD runs at 30 fps at most
    lastTime = now;
    shown += (target - shown) * (1 - Math.exp(-Math.min(dt, 100) / 350));
    if (Math.abs(target - shown) < 0.004) { shown = target; }
    paint();
  }
  if (shown !== target) { frame = requestAnimationFrame(tick); }
}
function setMain(v) {
  var l = limits(), state;
  fault = v === null;
  target = fault ? PARK : Math.round(v);
  state = fault ? "fault" : target >= l.warning ? "warning" : target >= l.caution ? "caution" : "";
  svg.setAttribute("class", state);
  byId("plateText").textContent = state === "warning" ? "WARNING" : state === "caution" ? "CAUTION" : "CPU";
  if (!frame && shown !== target) { lastTime = performance.now(); frame = requestAnimationFrame(tick); }
}
function setCounter(side, r, fallbackLabel) {
  byId(side + "Val").textContent = r ? r.value.toFixed(r.decimals) : "---";
  byId(side + "Lab").textContent = r ? r.label : fallbackLabel;
}

/* ---- Sensors ---- */
var plugin = null, pending = {}, nextId = 1, picked = null, busy = false, lastScan = 0;

function ask(method, id) {
  return new Promise(function (resolve) {
    var req = nextId++;
    var timer = setTimeout(function () { delete pending[req]; resolve(null); }, 3000);
    pending[req] = function (v) { clearTimeout(timer); delete pending[req]; resolve(v); };
    if (id === undefined) { plugin[method](req); } else { plugin[method](req, id); }
  });
}
function describe(id) {
  return Promise.all([ask("getSensorType", id), ask("getSensorKind", id), ask("getSensorName", id), ask("getSensorDeviceName", id)])
    .then(function (a) { return { id: id, type: a[0], kind: a[1], name: a[2] || "", device: a[3] || "" }; });
}
function isGpu(s) { return /^gpu/.test(s.kind || "") || /gpu|geforce|rtx|radeon|nvidia|graphics/i.test(s.name + " " + s.device); }
function scoreCoolant(s) {
  return (/coolant|liquid|water/i.test(s.name) ? 3 : 0) + (/\bH\d{2,3}i|cooler|pump/i.test(s.device) ? 2 : 0);
}
function scoreCpu(s) {
  if (isGpu(s) || scoreCoolant(s) > 0) { return 0; }
  return (s.kind === "package" || s.kind === "cpu-temp" ? 3 : 0) + (/package/i.test(s.name) ? 3 : 0) + (/\bcpu\b/i.test(s.name) ? 1 : 0) + (/intel|ryzen|\bcore\b/i.test(s.device) ? 1 : 0);
}
function scoreGpu(s) {
  if (!isGpu(s)) { return 0; }
  return 2 + (/geforce|rtx|radeon|nvidia/i.test(s.device) ? 3 : 0) - (/hot|mem|junction/i.test(s.name) ? 2 : 0);
}
function best(list, score) {
  var top = null, high = 1;
  list.forEach(function (s) { var n = score(s); if (n > high) { high = n; top = s; } });
  return top;
}
function labelFor(s) {
  if (isGpu(s)) { return "GPU"; }
  if (scoreCoolant(s) > 0) { return "COOLANT"; }
  if (scoreCpu(s) > 0) { return "CPU"; }
  return (s.name || "AUX").replace(/[^\x20-\x7e]/g, "").slice(0, 6).toUpperCase();
}
function pick() {
  var auto = prop("autoDetect", true);
  if (auto !== false && auto !== "false") {
    return ask("getAllSensorIds").then(function (ids) {
      return Promise.all(Array.from(ids || []).map(describe));
    }).then(function (all) {
      var temps = all.filter(function (s) { return s.type === "temperature"; });
      return { main: best(temps, scoreCpu), left: best(temps, scoreCoolant), right: best(temps, scoreGpu) };
    });
  }
  return Promise.all(["mainSensor", "leftSensor", "rightSensor"].map(function (n) {
    var id = prop(n, "");
    return id ? describe(id) : null;
  })).then(function (a) { return { main: a[0], left: a[1], right: a[2] }; });
}
function read(s) {
  if (!s) { return Promise.resolve(null); }
  return Promise.all([ask("sensorIsConnected", s.id), ask("getSensorValue", s.id), ask("getSensorUnits", s.id)]).then(function (a) {
    var v = parseFloat(a[1]), unit = String(a[2] || "").replace(/[^\x20-\x7e]/g, "").trim();
    if (a[0] === false || !isFinite(v)) { return null; }
    if (s.type === "temperature") {
      if (/F/i.test(unit)) { v = (v - 32) * 5 / 9; }
      unit = "";
    }
    return { value: v, decimals: s.type === "temperature" && scoreCoolant(s) > 0 ? 1 : 0, label: labelFor(s) + (unit ? " " + unit : "") };
  });
}
function poll() {
  var ready, mine;
  if (!plugin || busy) { return; }
  busy = true;
  if (!picked || ((!picked.main || !picked.left || !picked.right || fault) && Date.now() - lastScan > 10000)) {
    lastScan = Date.now();
    ready = pick().then(function (p) { picked = p; });
  } else {
    ready = Promise.resolve();
  }
  ready.then(function () {
    mine = picked;
    return Promise.all([read(mine.main), read(mine.left), read(mine.right)]);
  }).then(function (r) {
    if (mine !== picked) { return; }    // settings changed while reading
    setMain(r[0] && picked.main.type === "temperature" ? r[0].value : null);
    setCounter("left", r[1], "COOLANT");
    setCounter("right", r[2], "GPU");
  }).catch(function () {
    setMain(null);
    setCounter("left", null, "COOLANT");
    setCounter("right", null, "GPU");
  }).then(function () { busy = false; });
}
function onSensorsReady() {
  if (plugin || !window.plugins || !window.plugins.Sensorsdataprovider) { return; }
  plugin = window.plugins.Sensorsdataprovider;
  plugin.asyncResponse.connect(function (id, value) { if (pending[id]) { pending[id](value); } });
  poll();
}
function onSettings() {
  drawArcs();
  if (plugin) { picked = null; poll(); }
}

drawStatic();
drawArcs();
paint();
setMain(null);

/* Bare assignments on purpose: iCUE looks these names up as globals. */
icueEvents = { onDataUpdated: onSettings, onICUEInitialized: onSettings };
pluginSensorsdataproviderEvents = { onInitialized: onSensorsReady };

/* The plugin can be injected before or after this script, so keep looking. */
setInterval(function () { if (plugin) { poll(); } else { onSensorsReady(); } }, 1000);
onSensorsReady();
