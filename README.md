# IcueWidgets

Claude Code based iCUE widgets for Corsair round pump LCDs. Five instruments that turn the screen on your AIO pump into something worth looking at, all driven by live sensor data.

<p align="center">
  <img src="previews/all-widgets.png" alt="The five widgets side by side" width="100%" />
</p>

| Widget | In one line | Download |
|---|---|---|
| [Coolant Gauge](#coolant-gauge) | Aircraft-style coolant dial with CPU and GPU counters | [coolant-gauge.icuewidget](packages/coolant-gauge.icuewidget) |
| [CPU Gauge](#cpu-gauge) | The same instrument with CPU temperature on the dial | [cpu-gauge.icuewidget](packages/cpu-gauge.icuewidget) |
| [Flight Director](#flight-director) | A primary flight display flown by your temperatures and loads | [flight-director.icuewidget](packages/flight-director.icuewidget) |
| [Engine Display](#engine-display) | An airliner engine page: CPU is engine 1, GPU is engine 2 | [engine-display.icuewidget](packages/engine-display.icuewidget) |
| [Proximity Scope](#proximity-scope) | Every temperature sensor is a contact closing in on the center | [proximity-scope.icuewidget](packages/proximity-scope.icuewidget) |

All images and animations here were rendered from the real widget code with simulated readings.

**Contents:** [Requirements](#requirements) | [Install](#install) | [Widgets](#coolant-gauge) | [How sensors are found](#how-sensors-are-found) | [Troubleshooting](#troubleshooting) | [Build from source](#build-from-source) | [Status](#status)

## Requirements

- Windows, with iCUE 5.47 or later
- A Corsair cooler with a round 480x480 pump LCD. These were designed for the iCUE LINK H170i LCD.

Rectangular pump screens, keyboard LCDs and the XENEON EDGE are not supported.

## Install

1. Download a package from the table above.
2. Double-click it, or click "+" in the iCUE Widgets panel and select the file.
3. Assign the widget to the pump LCD.
4. Compare the readings with iCUE's own. If one is wrong, see [How sensors are found](#how-sensors-are-found).

Each widget has its own ID, so all five can be installed together.

---

## Coolant Gauge

<p align="center"><img src="previews/coolant-gauge.gif" alt="Coolant Gauge going from idle to warning and back" width="320" /></p>

A single-needle aircraft instrument for the one temperature that says most about your loop.

**What it shows**
- **Dial:** coolant temperature from 20 to 60 C, with green, amber and red arcs that follow your limits.
- **Drum readout:** the same value to a tenth of a degree, on rolling digits.
- **Counters:** CPU and GPU temperature.

**States:** normal, caution, warning, coolant sensor lost

<p align="center"><img src="previews/coolant-gauge.png" alt="Coolant Gauge states" width="100%" /></p>

At the caution limit, the COOLANT plate turns into an amber CAUTION. At the warning limit, it becomes a red WARNING. If the coolant sensor is lost, the needle parks and a striped OFF flag covers the readout, so a stale value is never displayed.

**Settings**

| Setting | Default | Range |
|---|---|---|
| Find sensors automatically | On | |
| Coolant (dial) | First temperature sensor | Any sensor; the dial accepts temperatures only |
| Left counter | CPU temperature | Any sensor |
| Right counter | GPU temperature | Any sensor |
| Caution from | 45 C | 30 to 58 C |
| Warning from | 55 C | 31 to 59 C |

The three sensor pickers apply only when automatic detection is off. A counter can show something other than a temperature: pick GPU power, for example, and its label becomes "GPU W".

Source: [widgets/CoolantGauge](widgets/CoolantGauge)

---

## CPU Gauge

<p align="center"><img src="previews/cpu-gauge.gif" alt="CPU Gauge going from idle to warning and back" width="320" /></p>

The same instrument with the CPU on the dial, for watching the chip rather than the loop.

**What it shows**
- **Dial:** CPU package temperature from 20 to 110 C.
- **Drum readout:** whole degrees, with a third digit from 100 up.
- **Counters:** coolant, to a tenth of a degree, and GPU temperature.

**States:** normal, caution, warning, no sensor data

<p align="center"><img src="previews/cpu-gauge.png" alt="CPU Gauge states" width="100%" /></p>

Caution and warning follow the CPU only: hot coolant does not trigger an alert in this widget. The needle is damped, so it glides through short boost spikes instead of twitching.

**Settings**

| Setting | Default | Range |
|---|---|---|
| Find sensors automatically | On | |
| CPU (dial) | CPU temperature | Any sensor; the dial accepts temperatures only |
| Left counter | First temperature sensor | Any sensor |
| Right counter | GPU temperature | Any sensor |
| Caution from | 90 C | 50 to 104 C |
| Warning from | 100 C | 51 to 105 C |

Source: [widgets/CpuGauge](widgets/CpuGauge)

---

## Flight Director

<p align="center"><img src="previews/flight-director.gif" alt="Flight Director as the GPU takes on load" width="320" /></p>

A primary flight display in which every element carries real data.

**How to read it**

| Element | Meaning |
|---|---|
| Horizon (pitch) | Coolant margin. The ladder reads degrees C below the coolant caution limit: cool is mostly sky, and past the limit you are in the ground. |
| Bank | Load balance. It banks left when the CPU works harder and right when the GPU does, by 0.3 degrees per point of load difference, up to 30 degrees. |
| Left tape | CPU temperature, with rolling digits |
| Right tape | GPU temperature, with rolling digits |
| Magenta number and bug | The caution limit of that tape |
| Amber and red bands | From caution to warning, and above warning |
| Magenta cross | Trend over about the last minute. It drops when the coolant is warming, and moves toward the chip that is heating faster. |
| Top cells | CPU and GPU load |
| Line under the cells | NORMAL, or the worst alert, such as CPU CAUTION |
| Compass | Pump speed, in hundreds of RPM |

The cross shows a trend. It does not give steering commands as a real flight director does.

**States:** idle, GPU load, CPU caution, coolant sensor lost

<p align="center"><img src="previews/flight-director.png" alt="Flight Director states" width="100%" /></p>

A lost temperature is replaced by an amber flag. If a load reading is missing, the wings stay level and the bank pointer disappears. If the pump reading is missing, the compass is hidden.

**Settings**

| Setting | Default | Range |
|---|---|---|
| Find sensors automatically | On | |
| Coolant, CPU and GPU temperature | Three pickers | Temperature sensors |
| CPU load, GPU load | Two pickers | Load sensors |
| Pump speed | One picker | Pump sensors |
| Coolant caution (horizon) | 45 C | 30 to 58 C |
| Coolant warning | 55 C | 31 to 59 C |
| CPU caution | 90 C | 50 to 104 C |
| CPU warning | 100 C | 51 to 105 C |
| GPU caution | 80 C | 50 to 94 C |
| GPU warning | 88 C | 51 to 95 C |

Source: [widgets/FlightDirector](widgets/FlightDirector)

---

## Engine Display

<p align="center"><img src="previews/engine-display.gif" alt="Engine Display as both chips take on load" width="320" /></p>

An airliner engine page. The left engine is the CPU, the right one is the GPU, and NO SMOKING is always ON.

**How to read it**

| Element | Meaning |
|---|---|
| LOAD dials | Load, 0 to 100 percent |
| Green number and magenta marker | One-minute average load |
| TEMP dials | Temperature, 0 to 110 C, with amber and red ticks at your limits |
| PWR W | Power draw in watts |
| FAN | Fan speed in RPM |
| COOLANT and PUMP | Coolant temperature in C and pump speed in RPM |
| Mode line | Thrust mode, replaced by the worst alert when something runs hot |

The mode comes from the higher of the two one-minute average loads:

| Mode | Average load |
|---|---|
| IDLE | Below 15% |
| CRZ | 15% to below 50% |
| CLB | 50% to below 85% |
| TO/GA | 85% and up |

**States:** idle, GPU load, CPU caution, coolant warning

<p align="center"><img src="previews/engine-display.png" alt="Engine Display states" width="100%" /></p>

Any reading that iCUE does not provide shows "---". A lost dial also hides its needle.

**Settings**

| Setting | Default | Range |
|---|---|---|
| Find sensors automatically | On | |
| Coolant, CPU and GPU temperature | Three pickers | Temperature sensors |
| CPU load, GPU load | Two pickers | Load sensors |
| Pump speed | One picker | Pump sensors |
| CPU power, GPU power | Two pickers | Power sensors |
| CPU fan, GPU fan | Two pickers | Fan sensors |
| Coolant caution, warning | 45 C, 55 C | 30 to 58 C, 31 to 59 C |
| CPU caution, warning | 90 C, 100 C | 50 to 104 C, 51 to 105 C |
| GPU caution, warning | 80 C, 88 C | 50 to 94 C, 51 to 95 C |

Source: [widgets/EngineDisplay](widgets/EngineDisplay)

---

## Proximity Scope

<p align="center"><img src="previews/proximity-scope.gif" alt="Proximity Scope as the CPU cores close in" width="320" /></p>

Something is out there, and it is getting warmer. Every temperature sensor that iCUE reports is a contact, and it closes in on the center as it nears its limit.

**How to read it**

| Element | Meaning |
|---|---|
| Distance from the center | Degrees left before that sensor's limit. The outer ring means 70 C or more to spare. |
| Color | Mint is safe, amber is under 25 C to spare, red is under 10 C |
| Ringed diamonds | The main CPU and GPU sensors |
| Small diamonds | CPU cores, other GPU sensors, and system sensors such as the board, memory and drives |
| Faint echoes | Where a contact was on the last three passes |
| Sweep | A contact only updates when the beam passes over it. The pump's real RPM sets the speed: faster pump, faster sweep. |
| Center | The closest contact and its remaining degrees. Under 10 C, it turns red and sends out a slow pulse. |
| Bottom plate | Coolant temperature and pump RPM |

The scope shows up to 32 CPU contacts, 6 GPU contacts and 8 system contacts. How big the swarm gets depends on whether iCUE lists each CPU core separately.

**States:** idle, GPU load, CPU load, everything hot

<p align="center"><img src="previews/proximity-scope.png" alt="Proximity Scope states" width="100%" /></p>

**Settings**

| Setting | Default | Range |
|---|---|---|
| Find coolant and pump automatically | On | |
| Coolant temperature | First temperature sensor | Temperature sensors |
| Pump speed | First pump sensor | Pump sensors |
| CPU limit | 100 C | 60 to 105 C |
| GPU limit | 88 C | 60 to 95 C |
| Other sensors limit | 80 C | 50 to 100 C |
| Coolant caution | 45 C | 30 to 58 C |
| Coolant warning | 55 C | 31 to 59 C |

GPU memory and hot spot sensors use a fixed 105 C limit, because they normally run hotter than the main GPU sensor.

Source: [widgets/ProximityScope](widgets/ProximityScope)

---

## How sensors are found

By default, each widget reads the list of sensors from iCUE and matches them by name, type and device:

| Reading | What it looks for |
|---|---|
| Coolant | A temperature named coolant, liquid or water, or one on a cooler or pump |
| CPU temperature | The package temperature, not a single core |
| GPU temperature | The main sensor of a GeForce or Radeon card, not its memory or hot spot |
| CPU fan | A fan on the AIO first, then one named CPU, then one on an iCUE LINK or Commander device |
| Pump | A pump on the AIO first, then any pump |

If a match is wrong, turn off "Find sensors automatically" and pick **all** the sensors yourself, because every picker takes effect at once. Proximity Scope always finds its CPU, GPU and system contacts itself, so its switch covers coolant and pump only.

Sensors are read once per second, and temperatures are always displayed in C, even if iCUE is set to Fahrenheit. The widgets make no network requests.

## Troubleshooting

| Symptom | What to do |
|---|---|
| OFF, NO DATA or an amber flag | The widget found no matching sensor. Turn off automatic detection and pick the sensors. |
| "---" in a counter or row | iCUE does not provide that reading, or its sensor was not matched. |
| A value differs from iCUE | The wrong sensor was matched. Pick it by hand. |
| CPU CAUTION flickers under load | Short boost spikes are reaching the limit. Raise the CPU caution setting. |
| One system contact always leads on the scope | Some parts, such as VRMs, run hot by design. Raise "Other sensors limit". |

## Build from source

The widgets are plain HTML, CSS and JavaScript, with no dependencies. Each folder in `widgets` is complete. Validate and package with Corsair's command-line tool:

```
npm install -g icuewidget-cli
icuewidget validate widgets/CoolantGauge
icuewidget package widgets/CoolantGauge -o packages/coolant-gauge.icuewidget
```

```
widgets/     source of each widget
packages/    ready-to-import .icuewidget files
previews/    images and animations used on this page
```

Corsair's documentation: [iCUE widgets](https://docs.elgato.com/icue/widgets/)

## Status

All five pass Corsair's validator with no warnings. They have been tested in a browser with simulated sensors, not yet on a physical pump LCD.

This is an independent project, not affiliated with or endorsed by Corsair.

## License

MIT. See [LICENSE](LICENSE).
