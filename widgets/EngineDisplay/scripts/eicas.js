var NS = "http://www.w3.org/2000/svg";
var SWEEP = 210, R = 62;       // dials start at 3 o'clock and run clockwise
var FULL = { cpuLoad: 100, gpuLoad: 100, cpu: 110, gpu: 110 };
var DIALS = Object.keys(FULL);
var shown = { cpuLoad: 0, gpuLoad: 0, cpu: 0, gpu: 0 };
var target = { cpuLoad: 0, gpuLoad: 0, cpu: 0, gpu: 0 };
var average = { cpuLoad: null, gpuLoad: null };   // one-minute averages
var frame = 0, lastTime = 0;

function el(name, attrs, parent, text) {
  var n = document.createElementNS(NS, name);
  Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
  if (text !== undefined) { n.textContent = text; }
  parent.appendChild(n);
  return n;
}
function byId(id) { return document.getElementById(id); }
/* iCUE may inject properties as globals or as sandbox variables: check both. */
function prop(name, fallback) {
  var v = window[name];
  if (v === undefined) {
    try { v = Function("return typeof " + name + " !== 'undefined' ? " + name + " : undefined")(); } catch (e) { v = undefined; }
  }
  return v === undefined || v === null || v === "" ? fallback : v;
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function limit(name, caution, warning) {
  var c = Number(prop(name + "Caution", caution));
  return { caution: c, warning: Math.max(Number(prop(name + "Warning", warning)), c + 1) };
}
function limits() {
  return { coolant: limit("coolant", 45, 55), cpu: limit("cpu", 90, 100), gpu: limit("gpu", 80, 88) };
}
function angle(name, v) { return clamp(v / FULL[name], 0, 1) * SWEEP; }
function at(deg, r) {
  var a = deg * Math.PI / 180;
  return (r * Math.cos(a)).toFixed(2) + " " + (r * Math.sin(a)).toFixed(2);
}

/* ---- Drawing ---- */
function mark(g, deg, color) {
  el("path", { d: "M" + at(deg, R - 1) + " L" + at(deg, R + 11), stroke: color, "stroke-width": 4 }, g);
}
function drawMarks() {
  var l = limits();
  ["cpu", "gpu"].forEach(function (n) {
    var g = byId(n + "Marks");
    g.textContent = "";
    mark(g, angle(n, l[n].caution), "#ffb000");
    mark(g, angle(n, l[n].warning), "#ff2a1f");
  });
}
function drawBugs() {
  ["cpuLoad", "gpuLoad"].forEach(function (n) {
    el("path", { id: n + "Bug", "class": "bug", d: "M74 -7 L63 0 L74 7", fill: "none", stroke: "#ff40ff", "stroke-width": 3.5 }, byId(n + "Marks"));
  });
}
function paint() {
  DIALS.forEach(function (n) {
    var a = angle(n, shown[n]);
    byId(n + "Needle").setAttribute("transform", "rotate(" + a.toFixed(2) + ")");
    byId(n + "Sector").setAttribute("d", "M0 0 L" + R + " 0 A" + R + " " + R + " 0 " + (a > 180 ? 1 : 0) + " 1 " + at(a, R) + " Z");
  });
}
function tick(now) {
  var dt = now - lastTime, k;
  frame = 0;
  if (dt >= 32) {                      // the LCD runs at 30 fps at most
    lastTime = now;
    k = 1 - Math.exp(-Math.min(dt, 100) / 350);
    DIALS.forEach(function (n) {
      shown[n] += (target[n] - shown[n]) * k;
      if (Math.abs(target[n] - shown[n]) < 0.02) { shown[n] = target[n]; }
    });
    paint();
  }
  if (DIALS.some(function (n) { return shown[n] !== target[n]; })) { frame = requestAnimationFrame(tick); }
}
function level(v, l) { return v === null ? 0 : v >= l.warning ? 2 : v >= l.caution ? 1 : 0; }
function showStatus(d, l) {
  var worst = 0, text = "", load = Math.max(average.cpuLoad || 0, average.gpuLoad || 0);
  [["coolant", "COOLANT"], ["cpu", "CPU"], ["gpu", "GPU"]].forEach(function (n) {
    var s = level(d[n[0]], l[n[0]]);
    if (s > worst) { worst = s; text = n[1] + (s === 2 ? " WARNING" : " CAUTION"); }
  });
  if (!worst) {
    if (d.coolant === null || d.cpu === null || d.gpu === null) { text = "NO DATA"; worst = 1; }
    else { text = load < 15 ? "IDLE" : load < 50 ? "CRZ" : load < 85 ? "CLB" : "TO/GA"; }
  }
  byId("status").textContent = text;
  byId("status").setAttribute("class", "mid " + (text.length > 11 ? "f22 " : "f28 ") + ["green", "amber", "red"][worst]);
}
function text(id, v, digits) {
  byId(id).textContent = v === null ? "---" : v.toFixed(digits || 0);
}
function show(d) {
  var l = limits();
  DIALS.forEach(function (n) {
    var s = d[n] === null ? "lost" : l[n] ? ["", "caution", "warning"][level(d[n], l[n])] : "";
    byId(n).setAttribute("class", s);
    target[n] = d[n] === null ? 0 : d[n];
    text(n + "Val", d[n]);
  });
  ["cpuLoad", "gpuLoad"].forEach(function (n) {
    var v = d[n];
    average[n] = v === null ? null : average[n] === null ? v : average[n] + (v - average[n]) / 60;
    byId(n === "cpuLoad" ? "cpuAvg" : "gpuAvg").textContent = v === null ? "" : average[n].toFixed(0);
    byId(n + "Bug").setAttribute("transform", "rotate(" + angle(n, average[n] || 0).toFixed(2) + ")");
  });
  text("cpuPower", d.cpuPower); text("gpuPower", d.gpuPower);
  text("cpuFan", d.cpuFan); text("gpuFan", d.gpuFan);
  text("coolantVal", d.coolant, 1); text("pumpVal", d.rpm);
  byId("coolantVal").setAttribute("class", "f34 " + (d.coolant === null ? "amber" : ["", "amber", "red"][level(d.coolant, l.coolant)]));
  showStatus(d, l);
  if (!frame) { lastTime = performance.now(); frame = requestAnimationFrame(tick); }
}
var EMPTY = { coolant: null, cpu: null, gpu: null, cpuLoad: null, gpuLoad: null, rpm: null, cpuPower: null, gpuPower: null, cpuFan: null, gpuFan: null };

/* ---- Sensors ---- */
var plugin = null, pending = {}, nextId = 1, picked = null, busy = false, lastScan = 0;
var WANTED = { coolant: "temperature", cpu: "temperature", gpu: "temperature", cpuLoad: "load", gpuLoad: "load", rpm: "pump", cpuPower: "power", gpuPower: "power", cpuFan: "fan", gpuFan: "fan" };
var SETTINGS = { coolant: "coolantSensor", cpu: "cpuSensor", gpu: "gpuSensor", cpuLoad: "cpuLoadSensor", gpuLoad: "gpuLoadSensor", rpm: "pumpSensor", cpuPower: "cpuPowerSensor", gpuPower: "gpuPowerSensor", cpuFan: "cpuFanSensor", gpuFan: "gpuFanSensor" };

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
function scoreCpuLoad(s) {
  if (isGpu(s) || /memory|frame|video|bus/.test(s.kind || "") || /mem|ram|disk|drive|ssd/i.test(s.name + " " + s.device)) { return 0; }
  return (/intel|ryzen|\bcore\b|\bcpu\b/i.test(s.device) ? 3 : 0) + (/\bcpu\b|total|package/i.test(s.name) ? 3 : 0) - (s.kind === "core" || /core\s*#?\d/i.test(s.name) ? 3 : 0);
}
function scoreGpuLoad(s) {
  if (!isGpu(s) || /memory|frame|video|bus/.test(s.kind || "") || /mem|video|bus|frame/i.test(s.name)) { return 0; }
  return 2 + (/geforce|rtx|radeon|nvidia/i.test(s.device) ? 3 : 0) + (s.kind === "gpu-load" ? 1 : 0);
}
function scorePump(s) { return 2 + scoreCoolant(s); }
function scoreCpuPower(s) {
  if (isGpu(s)) { return 0; }
  return (/intel|ryzen|\bcore\b|\bcpu\b/i.test(s.device) ? 3 : 0) + (/\bcpu\b/i.test(s.name) ? 2 : 0) + (/package/i.test((s.kind || "") + s.name) ? 1 : 0);
}
function scoreGpuPower(s) {
  if (!isGpu(s)) { return 0; }
  return 2 + (/geforce|rtx|radeon|nvidia/i.test(s.device) ? 3 : 0) + (s.kind === "total-power-draw" ? 1 : 0);
}
function scoreCpuFan(s) {
  if (isGpu(s)) { return 0; }
  return (/\bH\d{2,3}i/i.test(s.device) ? 4 : 0) + (/\bcpu\b/i.test(s.name) ? 3 : 0) + (/icue|link|commander/i.test(s.device) ? 2 : 0);
}
function scoreGpuFan(s) { return isGpu(s) ? 2 + (/geforce|rtx|radeon|nvidia/i.test(s.device) ? 3 : 0) : 0; }
var SCORES = { coolant: scoreCoolant, cpu: scoreCpu, gpu: scoreGpu, cpuLoad: scoreCpuLoad, gpuLoad: scoreGpuLoad, rpm: scorePump, cpuPower: scoreCpuPower, gpuPower: scoreGpuPower, cpuFan: scoreCpuFan, gpuFan: scoreGpuFan };

function pick() {
  var auto = prop("autoDetect", true), names = Object.keys(WANTED);
  if (auto !== false && auto !== "false") {
    return ask("getAllSensorIds").then(function (ids) {
      return Promise.all(Array.from(ids || []).map(describe));
    }).then(function (all) {
      var out = {};
      names.forEach(function (n) {
        out[n] = best(all.filter(function (s) { return s.type === WANTED[n]; }), SCORES[n]);
      });
      return out;
    });
  }
  return Promise.all(names.map(function (n) {
    var id = prop(SETTINGS[n], "");
    return id ? describe(id) : null;
  })).then(function (a) {
    var out = {};
    names.forEach(function (n, i) { out[n] = a[i] && a[i].type === WANTED[n] ? a[i] : null; });
    return out;
  });
}
function read(s) {
  if (!s) { return Promise.resolve(null); }
  return Promise.all([ask("sensorIsConnected", s.id), ask("getSensorValue", s.id), ask("getSensorUnits", s.id)]).then(function (a) {
    var v = parseFloat(a[1]);
    if (a[0] === false || !isFinite(v)) { return null; }
    return s.type === "temperature" && /F/i.test(String(a[2] || "")) ? (v - 32) * 5 / 9 : v;
  });
}
function poll() {
  var names = Object.keys(WANTED), ready = Promise.resolve(), mine, missing;
  if (!plugin || busy) { return; }
  busy = true;
  missing = !picked || names.some(function (n) { return !picked[n] || picked[n].lost; });
  if (!picked || (missing && Date.now() - lastScan > 10000)) {
    lastScan = Date.now();
    ready = pick().then(function (p) { picked = p; });
  }
  ready.then(function () {
    mine = picked;
    return Promise.all(names.map(function (n) { return read(mine && mine[n]); }));
  }).then(function (r) {
    var d = {};
    if (!mine || mine !== picked) { return; }     // settings changed while reading
    names.forEach(function (n, i) {
      d[n] = r[i];
      if (mine[n]) { mine[n].lost = r[i] === null; }
    });
    show(d);
  }).catch(function () { show(EMPTY); }).then(function () { busy = false; });
}
function onSensorsReady() {
  if (plugin || !window.plugins || !window.plugins.Sensorsdataprovider) { return; }
  plugin = window.plugins.Sensorsdataprovider;
  plugin.asyncResponse.connect(function (id, value) { if (pending[id]) { pending[id](value); } });
  poll();
}
function onSettings() {
  drawMarks();
  if (plugin) { picked = null; poll(); }
}

drawBugs();
drawMarks();
paint();
show(EMPTY);

/* Bare assignments on purpose: iCUE looks these names up as globals. */
icueEvents = { onDataUpdated: onSettings, onICUEInitialized: onSettings };
pluginSensorsdataproviderEvents = { onInitialized: onSensorsReady };

/* The plugin can be injected before or after this script, so keep looking. */
setInterval(function () { if (plugin) { poll(); } else { onSensorsReady(); } }, 1000);
onSensorsReady();
