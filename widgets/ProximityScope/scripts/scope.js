var CX = 240, CY = 240;
var HULL = 66;                 // contacts reach this ring at their limit
var RIM = 206;                 // contacts this far out have SPAN degrees or more to spare
var SPAN = 70;
var FONT = "Bahnschrift, 'DIN Alternate', 'Roboto Condensed', Arial, sans-serif";
var MINT = "120,255,196", AMBER = "255,176,40", RED = "255,72,56";
/* Bearings in degrees clockwise from the top. The bottom is kept free for the coolant plate. */
var SECTORS = {
  cpu: { from: -62, to: 62, max: 32 },
  gpu: { from: 74, to: 138, max: 6 },
  system: { from: 222, to: 286, max: 8 }
};
var canvas = document.getElementById("scope");
var ctx = canvas.getContext("2d");
var face = document.createElement("canvas");
var contacts = [], coolant = null, rpm = null, nearest = null;
var sweep = 0, lastTime = 0;

/* iCUE may inject properties as globals or as sandbox variables: check both. */
function prop(name, fallback) {
  var v = window[name];
  if (v === undefined) {
    try { v = Function("return typeof " + name + " !== 'undefined' ? " + name + " : undefined")(); } catch (e) { v = undefined; }
  }
  return v === undefined || v === null || v === "" ? fallback : v;
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function num(name, fallback) { return Number(prop(name, fallback)); }
function xy(deg, r) {
  var a = deg * Math.PI / 180;
  return [CX + r * Math.sin(a), CY - r * Math.cos(a)];
}
function rgba(c, a) { return "rgba(" + c + "," + clamp(a, 0, 1).toFixed(3) + ")"; }
function tone(margin) { return margin < 10 ? RED : margin < 25 ? AMBER : MINT; }
function radius(margin) { return HULL + clamp(margin, 0, SPAN) / SPAN * (RIM - HULL); }
function write(g, text, x, y, size, color, weight) {
  g.font = (weight || 400) + " " + size + "px " + FONT;
  g.textAlign = "center";
  g.fillStyle = color;
  g.fillText(text, x, y);
}

/* ---- Fixed face, drawn once ---- */
function drawFace() {
  var g, d, r, p, q, grad;
  face.width = 480; face.height = 480;
  g = face.getContext("2d");
  grad = g.createRadialGradient(CX, CY, 40, CX, CY, 240);
  grad.addColorStop(0, "#06231d"); grad.addColorStop(1, "#010807");
  g.fillStyle = grad;
  g.fillRect(0, 0, 480, 480);
  [10, 25, 45, SPAN].forEach(function (m) {
    r = radius(m);
    for (d = 0; d < 360; d += 360 / Math.round(r / 2.2)) {        // dotted range rings
      p = xy(d, r);
      g.fillStyle = rgba(m === 10 ? RED : m === 25 ? AMBER : MINT, 0.8);
      g.fillRect(p[0] - 1, p[1] - 1, 2, 2);
    }
  });
  Object.keys(SECTORS).forEach(function (n) {                     // sector edges and outer bands
    var s = SECTORS[n];
    g.strokeStyle = rgba(MINT, 0.75); g.lineWidth = 4;
    g.beginPath();
    g.arc(CX, CY, 234, (s.from - 95) * Math.PI / 180, (s.to - 85) * Math.PI / 180);
    g.stroke();
    [s.from - 5, s.to + 5].forEach(function (e) {
      p = xy(e, HULL + 8); q = xy(e, 234);
      g.strokeStyle = rgba(MINT, 0.22); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
    });
  });
}
function curved(g, text, bearing, r) {
  g.save();
  g.translate(CX, CY);
  g.rotate(bearing * Math.PI / 180);
  write(g, text, 0, -r, 20, rgba(MINT, 0.95), 600);
  g.restore();
}

/* ---- Contacts ---- */
function diamond(p, s, color, a, solid) {
  ctx.beginPath();
  ctx.moveTo(p[0], p[1] - s); ctx.lineTo(p[0] + s, p[1]); ctx.lineTo(p[0], p[1] + s); ctx.lineTo(p[0] - s, p[1]);
  ctx.closePath();
  if (solid) { ctx.fillStyle = rgba(color, a); ctx.fill(); }
  else { ctx.strokeStyle = rgba(color, a); ctx.lineWidth = 2; ctx.stroke(); }
}
function drawContact(c, now) {
  var age, glow, p, g, color;
  if (c.seen === null) { return; }
  age = (now - c.lit) / 1000;
  glow = 0.38 + 0.62 * Math.exp(-age / 1.3);                      // fades, but never vanishes
  color = tone(c.seen);
  c.trail.forEach(function (m, i) {                               // echoes of the previous passes
    if (Math.abs(m - c.seen) > 1) { diamond(xy(c.bearing, radius(m)), c.main ? 6 : 4, color, 0.12 + 0.08 * i, true); }
  });
  p = xy(c.bearing, radius(c.seen));
  g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], c.main ? 26 : 15);
  g.addColorStop(0, rgba(color, 0.55 * glow)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(p[0] - 26, p[1] - 26, 52, 52);
  diamond(p, c.main ? 9 : 5.5, color, glow, true);
  if (c.main) { diamond(p, 15, color, glow, false); }
}
function drawSweep() {
  var start = (sweep - 90) * Math.PI / 180, g = ctx.createConicGradient(start, CX, CY), p, q;
  g.addColorStop(0, rgba(MINT, 0)); g.addColorStop(0.78, rgba(MINT, 0)); g.addColorStop(1, rgba(MINT, 0.3));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(CX, CY, 230, 0, Math.PI * 2); ctx.fill();
  p = xy(sweep, HULL); q = xy(sweep, 230);
  ctx.strokeStyle = rgba(MINT, 0.9); ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
}
function drawHull(now) {
  var margin = nearest ? nearest.margin : null;
  var color = margin === null ? AMBER : tone(margin), phase, i;
  ctx.fillStyle = "#020b09";
  ctx.beginPath(); ctx.arc(CX, CY, HULL - 4, 0, Math.PI * 2); ctx.fill();
  if (margin !== null && margin < 10) {                           // slow pulse, once every 1.6 s
    phase = (now % 1600) / 1600;
    ctx.strokeStyle = rgba(RED, 0.8 * (1 - phase)); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(CX, CY, HULL + phase * 60, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = rgba(color, 0.95); ctx.lineWidth = 4;
  for (i = 0; i < 6; i += 1) {                                    // segmented hull
    ctx.beginPath();
    ctx.arc(CX, CY, HULL - 5, (i * 60 + 4) * Math.PI / 180, (i * 60 + 56) * Math.PI / 180);
    ctx.stroke();
  }
  if (margin === null) {
    write(ctx, "NO", CX, 236, 28, rgba(AMBER, 1), 600);
    write(ctx, "DATA", CX, 264, 28, rgba(AMBER, 1), 600);
    return;
  }
  write(ctx, nearest.label, CX, 212, 22, rgba(color, 1), 600);
  write(ctx, (margin > 0 ? "" : "+") + Math.abs(Math.round(margin)), CX, 257, 50, rgba(color, 1), 600);
  write(ctx, margin > 0 ? "TO LIMIT" : "OVER", CX, 280, 18, rgba(color, 0.95), 600);
}
function drawPlate() {
  var c = num("coolantCaution", 45), w = Math.max(num("coolantWarning", 55), c + 1);
  var color = coolant === null ? AMBER : coolant >= w ? RED : coolant >= c ? AMBER : MINT;
  ctx.fillStyle = "rgba(2,11,9,0.88)";
  ctx.strokeStyle = rgba(color, 0.8); ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(192, 344); ctx.lineTo(288, 344); ctx.lineTo(312, 368); ctx.lineTo(300, 440); ctx.lineTo(180, 440); ctx.lineTo(168, 368);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  write(ctx, "COOLANT", CX, 366, 19, rgba(MINT, 0.95), 600);
  write(ctx, coolant === null ? "---" : coolant.toFixed(1), CX, 404, 40, rgba(color, 1), 600);
  write(ctx, rpm === null ? "PUMP ---" : Math.round(rpm) + " RPM", CX, 430, 19, rgba(MINT, 0.95), 600);
}
function passed(bearing, from, to) {
  var b = ((bearing - from) % 360 + 360) % 360;
  return b > 0 && b <= to - from;
}
function draw(now) {
  var dt = now - lastTime, period, next;
  requestAnimationFrame(draw);
  if (dt < 32) { return; }                                        // the LCD runs at 30 fps at most
  lastTime = now;
  period = rpm ? clamp(9600 / rpm, 2.5, 8) : 6;                   // the pump drives the sweep
  next = sweep + Math.min(dt, 200) / 1000 / period * 360;
  contacts.forEach(function (c) {
    if (!passed(c.bearing, sweep, next)) { return; }
    if (c.seen !== null) { c.trail.push(c.seen); c.trail = c.trail.slice(-3); }
    if (c.margin === null) { c.trail = []; }
    c.seen = c.margin;
    c.lit = now;
  });
  sweep = next % 360;
  ctx.drawImage(face, 0, 0);
  drawSweep();
  contacts.forEach(function (c) { if (!c.main) { drawContact(c, now); } });
  contacts.forEach(function (c) { if (c.main) { drawContact(c, now); } });
  curved(ctx, "CPU", 0, 213);
  curved(ctx, "GPU", 106, 213);
  curved(ctx, "SYS", 254, 213);
  drawHull(now);
  drawPlate();
}

/* ---- Sensors ---- */
var plugin = null, pending = {}, nextId = 1, found = null, busy = false, lastScan = 0;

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
function best(list, score) {
  var top = null, high = 1;
  list.forEach(function (s) { var n = score(s); if (n > high) { high = n; top = s; } });
  return top;
}
function sectorOf(s) {
  if (isGpu(s)) { return "gpu"; }
  if (/^(core|package|cpu-temp)$/.test(s.kind || "") || /intel|ryzen|\bcore\b/i.test(s.device)) { return "cpu"; }
  return "system";
}
function limitOf(c) {
  if (c.sector === "cpu") { return num("cpuLimit", 100); }
  if (c.sector === "system") { return num("systemLimit", 80); }
  return /mem|junction|hot/i.test(c.sensor.name) ? 105 : num("gpuLimit", 88);   // memory and hot spot run hotter by design
}
function labelOf(c) { return { cpu: "CPU", gpu: "GPU", system: "SYS" }[c.sector]; }
function build(temps) {
  var out = [];
  Object.keys(SECTORS).forEach(function (n) {
    var s = SECTORS[n];
    var list = temps.filter(function (t) { return sectorOf(t) === n; }).slice(0, s.max);
    var lead = n === "system" ? null : best(list, n === "cpu" ? function (t) {
      return 2 + (t.kind === "package" || /package/i.test(t.name) ? 3 : 0) - (t.kind === "core" ? 1 : 0);
    } : function (t) {
      return 2 + (/geforce|rtx|radeon|nvidia/i.test(t.device) ? 3 : 0) - (/hot|mem|junction/i.test(t.name) ? 2 : 0);
    });
    if (lead) {                                                   // the main sensor sits mid sector
      list = list.filter(function (t) { return t !== lead; });
      list.splice(Math.floor(list.length / 2), 0, lead);
    }
    list.forEach(function (t, i) {
      out.push({
        sensor: t, sector: n, main: t === lead, margin: null, seen: null, lit: 0, trail: [],
        bearing: s.from + (i + 0.5) / list.length * (s.to - s.from)
      });
    });
  });
  return out;
}
function scan() {
  var auto = prop("autoDetect", true), manual = auto === false || auto === "false";
  return ask("getAllSensorIds").then(function (ids) {
    return Promise.all(Array.from(ids || []).map(describe));
  }).then(function (all) {
    var temps = all.filter(function (s) { return s.type === "temperature"; });
    var pumps = all.filter(function (s) { return s.type === "pump"; });
    function byIdIn(list, id) { return list.filter(function (s) { return s.id === id; })[0] || null; }
    var c = manual ? byIdIn(temps, prop("coolantSensor", "")) : best(temps, scoreCoolant);
    var p = manual ? byIdIn(pumps, prop("pumpSensor", "")) : best(pumps, function (s) { return 2 + scoreCoolant(s); });
    var rest = temps.filter(function (s) { return s !== c; });
    var key = rest.map(function (s) { return s.id; }).join("|");
    if (!found || found.key !== key) { contacts = build(rest); }
    found = { key: key, coolant: c, pump: p };
  });
}
function read(s) {
  if (!s) { return Promise.resolve(null); }
  return Promise.all([ask("sensorIsConnected", s.id), ask("getSensorValue", s.id), ask("getSensorUnits", s.id)]).then(function (a) {
    var v = parseFloat(a[1]);
    if (a[0] === false || !isFinite(v)) { return null; }
    if (s.type !== "temperature") { return v; }
    if (/F/i.test(String(a[2] || ""))) { v = (v - 32) * 5 / 9; }
    return v > 0 && v < 150 ? v : null;                           // unplugged probes report nonsense
  });
}
function lose() {
  coolant = null; rpm = null; nearest = null;
  contacts.forEach(function (c) { c.margin = null; });
}
function poll() {
  var ready = Promise.resolve(), list, mine;
  if (!plugin || busy) { return; }
  busy = true;
  if (!found || Date.now() - lastScan > 30000) {                  // also picks up new or removed sensors
    lastScan = Date.now();
    ready = scan();
  }
  ready.then(function () {
    mine = found; list = contacts;
    return Promise.all([read(mine.coolant), read(mine.pump)].concat(list.map(function (c) { return read(c.sensor); })));
  }).then(function (r) {
    var near = null;
    if (mine !== found) { return; }                               // settings changed while reading
    coolant = r[0]; rpm = r[1];
    list.forEach(function (c, i) {
      var v = r[i + 2];
      c.margin = v === null ? null : limitOf(c) - v;
      if (c.margin !== null && (!near || c.margin < near.margin)) { near = { margin: c.margin, label: labelOf(c) }; }
    });
    nearest = near;
  }).catch(lose).then(function () { busy = false; });
}
function onSensorsReady() {
  if (plugin || !window.plugins || !window.plugins.Sensorsdataprovider) { return; }
  plugin = window.plugins.Sensorsdataprovider;
  plugin.asyncResponse.connect(function (id, value) { if (pending[id]) { pending[id](value); } });
  poll();
}
function onSettings() { if (plugin) { found = null; poll(); } }

drawFace();
requestAnimationFrame(draw);

/* Bare assignments on purpose: iCUE looks these names up as globals. */
icueEvents = { onDataUpdated: onSettings, onICUEInitialized: onSettings };
pluginSensorsdataproviderEvents = { onInitialized: onSensorsReady };

/* The plugin can be injected before or after this script, so keep looking. */
setInterval(function () { if (plugin) { poll(); } else { onSensorsReady(); } }, 1000);
onSensorsReady();
