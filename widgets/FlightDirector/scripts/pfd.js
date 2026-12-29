var NS = "http://www.w3.org/2000/svg";
var CX = 240, CY = 208;        // centre of the attitude display
var PX_PITCH = 4.6;            // pixels per degree C on the ladder
var PX_TAPE = 4;               // pixels per degree C on the tapes
var DRUM_H = 40;
var pfd = document.getElementById("pfd");
var drums = {};
/* Animated values: a = shown, b = target. Null target means no data. */
var anim = {
  margin: { a: 0, b: 0 }, bank: { a: 0, b: 0 }, cpu: { a: 40, b: 40 }, gpu: { a: 40, b: 40 },
  rpm: { a: 0, b: 0 }, fdx: { a: 0, b: 0 }, fdy: { a: 0, b: 0 }
};
var frame = 0, lastTime = 0;
var trend = {};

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
function line(g, x1, y1, x2, y2, w, color) {
  el("line", { x1: x1, y1: y1, x2: x2, y2: y2, stroke: color || "#fff", "stroke-width": w }, g);
}

/* ---- Fixed artwork ---- */
function drawAttitude() {
  var g = byId("pitch"), d, y, half, a, r;
  el("rect", { x: -160, y: CY, width: 800, height: 700, fill: "#8b4513" }, g);
  line(g, -160, CY, 640, CY, 3);
  g = byId("ladder");
  for (d = -40; d <= 40; d += 2.5) {
    if (d === 0) { continue; }
    y = CY - d * PX_PITCH;
    half = d % 10 === 0 ? 38 : d % 5 === 0 ? 20 : 10;
    line(g, CX - half, y, CX + half, y, 2);
    if (d % 10 === 0) {
      el("text", { x: CX - half - 14, y: y + 6, "class": "f18" }, g, String(Math.abs(d)));
      el("text", { x: CX + half + 14, y: y + 6, "class": "f18" }, g, String(Math.abs(d)));
    }
  }
  [-30, -20, -10, 10, 20, 30].forEach(function (b) {
    a = b * Math.PI / 180; r = Math.abs(b) === 30 ? 118 : 110;
    line(byId("bankScale"), CX + 98 * Math.sin(a), CY - 98 * Math.cos(a), CX + r * Math.sin(a), CY - r * Math.cos(a), 2.5);
  });
}
function drawDrums(name, cols) {
  drums[name] = cols.map(function (x, c) {
    var s = el("g", {}, byId(name + "Drums")), i;
    for (i = 0; i <= 10; i += 1) {
      if (c > 0 || i > 0) { el("text", { x: x, y: 220 + i * DRUM_H, "class": "f34" }, s, String(i % 10)); }
    }
    return s;
  });
}
function drawTape(name, l) {
  var g = byId(name + "Tape"), left = name === "cpu", t, y;
  var edge = left ? 112 : 368, dir = left ? -1 : 1;
  function bar(from, to, color) {
    el("rect", { x: left ? 105 : 368, y: CY - to * PX_TAPE, width: 7, height: (to - from) * PX_TAPE, fill: color }, g);
  }
  g.textContent = "";
  bar(l.caution, l.warning, "#ffb000");
  bar(l.warning, 150, "#ff2a1f");
  for (t = 0; t <= 150; t += 5) {
    y = CY - t * PX_TAPE;
    line(g, edge + dir * 8, y, edge + dir * (t % 10 === 0 ? 20 : 15), y, 2.5);
    if (t % 10 === 0) { el("text", { x: left ? 68 : 412, y: y + 8, "class": "f22" }, g, String(t)); }
  }
  y = CY - l.caution * PX_TAPE;
  el("path", { d: "M" + edge + " " + (y - 12) + " h" + dir * 24 + " v24 h" + dir * -24 + " v-6 l" + dir * 7 + " -6 l" + dir * -7 + " -6 z", fill: "none", stroke: "#ff00ff", "stroke-width": 2.5 }, g);
  byId(name + "Lim").textContent = String(l.caution);
}
function drawCard() {
  var g = byId("card"), r;
  for (r = 0; r <= 50; r += 1) {
    (function (h) {
      var t = el("g", { transform: "rotate(" + h * 10 + " 240 604)" }, g);
      line(t, 240, 396, 240, h % 2 === 0 ? 408 : 403, 2.5);
      if (h % 2 === 0) { el("text", { x: 240, y: 428, "class": "f20" }, t, String(h)); }
    }(r));
  }
}

/* ---- Moving parts ---- */
function paintTape(name, v) {
  var units, tens, hundreds;
  v = clamp(v, 0, 150);
  byId(name + "Tape").setAttribute("transform", "translate(0 " + (v * PX_TAPE).toFixed(2) + ")");
  units = v % 10;
  tens = Math.floor(v / 10) % 10 + Math.max(0, units - 9);
  hundreds = Math.floor(v / 100) + Math.max(0, tens - 9);
  [hundreds, tens, units].forEach(function (d, i) {
    drums[name][i].setAttribute("transform", "translate(0 " + (-d * DRUM_H).toFixed(2) + ")");
  });
}
function paint() {
  byId("roll").setAttribute("transform", "rotate(" + (-anim.bank.a).toFixed(2) + " " + CX + " " + CY + ")");
  ["pitch", "ladder"].forEach(function (id) {
    byId(id).setAttribute("transform", "translate(0 " + (clamp(anim.margin.a, -22, 22) * PX_PITCH).toFixed(2) + ")");
  });
  byId("fdH").setAttribute("transform", "translate(0 " + anim.fdy.a.toFixed(2) + ")");
  byId("fdV").setAttribute("transform", "translate(" + anim.fdx.a.toFixed(2) + " 0)");
  byId("card").setAttribute("transform", "rotate(" + (-anim.rpm.a / 10).toFixed(2) + " 240 604)");
  paintTape("cpu", anim.cpu.a);
  paintTape("gpu", anim.gpu.a);
}
function tick(now) {
  var dt = now - lastTime, moving = false, k;
  frame = 0;
  if (dt >= 32) {                      // the LCD runs at 30 fps at most
    lastTime = now;
    k = 1 - Math.exp(-Math.min(dt, 100) / 350);
    Object.keys(anim).forEach(function (n) {
      var v = anim[n];
      v.a += (v.b - v.a) * k;
      if (Math.abs(v.b - v.a) < 0.01) { v.a = v.b; }
    });
    paint();
  }
  Object.keys(anim).forEach(function (n) { if (anim[n].a !== anim[n].b) { moving = true; } });
  if (moving) { frame = requestAnimationFrame(tick); }
}
/* Recent average minus one-minute average: positive means rising. */
function rising(name, v) {
  var t = trend[name];
  if (v === null) { delete trend[name]; return 0; }
  if (!t) { t = trend[name] = { fast: v, slow: v }; }
  t.fast += (v - t.fast) / 8;
  t.slow += (v - t.slow) / 60;
  return t.fast - t.slow;
}
function flagged(id, on) { byId(id).setAttribute("class", on ? "off" : ""); }
function showStatus(d, l) {
  var worst = 0, text = "NORMAL";
  [["coolant", "COOLANT"], ["cpu", "CPU"], ["gpu", "GPU"]].forEach(function (n) {
    var v = d[n[0]], s = v === null ? 0 : v >= l[n[0]].warning ? 2 : v >= l[n[0]].caution ? 1 : 0;
    if (s > worst) { worst = s; text = n[1] + (s === 2 ? " WARNING" : " CAUTION"); }
  });
  if (!worst && (d.coolant === null || d.cpu === null || d.gpu === null)) { text = "NO DATA"; worst = 1; }
  byId("status").textContent = text;
  byId("status").setAttribute("class", "f24 " + ["green", "amber", "red"][worst]);
  byId("coolantVal").setAttribute("class", "f38 " + (d.coolant === null ? "" : d.coolant >= l.coolant.warning ? "red" : d.coolant >= l.coolant.caution ? "amber" : ""));
}
function show(d) {
  var l = limits(), dc = rising("coolant", d.coolant), dl = rising("cpu", d.cpu), dr = rising("gpu", d.gpu);
  var loads = d.cpuLoad !== null && d.gpuLoad !== null;
  flagged("att", d.coolant === null); flagged("cpu", d.cpu === null); flagged("gpu", d.gpu === null);
  if (d.coolant !== null) { anim.margin.b = l.coolant.caution - d.coolant; }
  if (d.cpu !== null) { anim.cpu.b = Math.round(d.cpu); }
  if (d.gpu !== null) { anim.gpu.b = Math.round(d.gpu); }
  anim.bank.b = loads ? clamp((d.gpuLoad - d.cpuLoad) * 0.3, -30, 30) : 0;
  anim.fdy.b = clamp(dc * 14, -56, 56);
  anim.fdx.b = d.cpu !== null && d.gpu !== null ? clamp((dr - dl) * 3, -56, 56) : 0;
  if (d.rpm !== null) { anim.rpm.b = clamp(d.rpm, 0, 5000); }
  byId("bankPtr").style.display = loads ? "" : "none";
  byId("pump").style.display = d.rpm === null ? "none" : "";
  byId("coolantVal").textContent = d.coolant === null ? "---" : d.coolant.toFixed(1);
  byId("cpuLoad").textContent = "CPU " + (d.cpuLoad === null ? "---" : Math.round(d.cpuLoad) + "%");
  byId("gpuLoad").textContent = "GPU " + (d.gpuLoad === null ? "---" : Math.round(d.gpuLoad) + "%");
  showStatus(d, l);
  if (!frame) { lastTime = performance.now(); frame = requestAnimationFrame(tick); }
}
var EMPTY = { coolant: null, cpu: null, gpu: null, cpuLoad: null, gpuLoad: null, rpm: null };

/* ---- Sensors ---- */
var plugin = null, pending = {}, nextId = 1, picked = null, busy = false, lastScan = 0;
var WANTED = { coolant: "temperature", cpu: "temperature", gpu: "temperature", cpuLoad: "load", gpuLoad: "load", rpm: "pump" };
var SETTINGS = { coolant: "coolantSensor", cpu: "cpuSensor", gpu: "gpuSensor", cpuLoad: "cpuLoadSensor", gpuLoad: "gpuLoadSensor", rpm: "pumpSensor" };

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
var SCORES = { coolant: scoreCoolant, cpu: scoreCpu, gpu: scoreGpu, cpuLoad: scoreCpuLoad, gpuLoad: scoreGpuLoad, rpm: scorePump };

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
  var l = limits();
  drawTape("cpu", l.cpu);
  drawTape("gpu", l.gpu);
  if (plugin) { picked = null; poll(); }
}

drawAttitude();
drawCard();
drawDrums("cpu", [46, 67, 88]);
drawDrums("gpu", [392, 413, 434]);
onSettings();
paint();
show(EMPTY);

/* Bare assignments on purpose: iCUE looks these names up as globals. */
icueEvents = { onDataUpdated: onSettings, onICUEInitialized: onSettings };
pluginSensorsdataproviderEvents = { onInitialized: onSensorsReady };

/* The plugin can be injected before or after this script, so keep looking. */
setInterval(function () { if (plugin) { poll(); } else { onSensorsReady(); } }, 1000);
onSensorsReady();
