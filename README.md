# IcueWidgets

Claude Code based iCUE widgets for Corsair round pump LCDs (480x480), made for the iCUE LINK H170i LCD.

## Widgets

| Widget | What it shows | Package |
|---|---|---|
| Coolant Gauge | Aircraft-style coolant dial, with CPU and GPU counters | [coolant-gauge.icuewidget](packages/coolant-gauge.icuewidget) |
| CPU Gauge | The same dial for CPU temperature, with coolant and GPU counters | [cpu-gauge.icuewidget](packages/cpu-gauge.icuewidget) |
| Flight Director | Flight display: coolant margin as pitch, CPU/GPU load balance as bank, temperatures on the tapes, pump speed on the compass | [flight-director.icuewidget](packages/flight-director.icuewidget) |
| Engine Display | Engine page: load and temperature dials, power, fans, coolant and pump | [engine-display.icuewidget](packages/engine-display.icuewidget) |
| Proximity Scope | Every temperature sensor is a contact that closes in on the center as it nears its limit | [proximity-scope.icuewidget](packages/proximity-scope.icuewidget) |

## Previews

The readings are simulated.

### Coolant Gauge
![Coolant Gauge](previews/coolant-gauge.png)

### CPU Gauge
![CPU Gauge](previews/cpu-gauge.png)

### Flight Director
![Flight Director](previews/flight-director.png)

### Engine Display
![Engine Display](previews/engine-display.png)

### Proximity Scope
![Proximity Scope](previews/proximity-scope.gif)

## Install

Requires iCUE 5.47 or later.

1. Download a package from `packages`.
2. Double-click it, or click "+" in the iCUE Widgets panel and select it.
3. Assign the widget to the pump LCD.

Sensors are found by name. If a reading is wrong, turn off the automatic detection switch in the widget settings and pick the sensors by hand. Proximity Scope always finds its CPU, GPU and system contacts itself; its switch covers coolant and pump only.

## Build

The source of each widget is in `widgets`: plain HTML, CSS and JavaScript, with no dependencies. Validate and package with Corsair's command-line tool:

```
npm install -g icuewidget-cli
icuewidget validate widgets/CoolantGauge
icuewidget package widgets/CoolantGauge -o packages/coolant-gauge.icuewidget
```

## Status

All five pass the validator with no warnings. They were tested in a browser with simulated sensors, not yet on a physical pump LCD.

## License

See [LICENSE](LICENSE).
