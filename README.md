# Power Branch Card

A live power flow card for Home Assistant with no limit on the number of devices branching off Home. Devices can be grouped under other devices.

![Day and night examples in the dark theme](images/dark.png)

It follows your theme, light or dark: [light theme example](images/light.png).

- Any number of devices, nested to any depth
- An **Untracked** node for the load your devices don't explain
- One dot per line, and its speed shows how much power is flowing
- Unused lines stay visible in grey
- Set up in the visual editor or YAML
- No dependencies and no build step

## Install

### HACS

1. In HACS, open the three-dot menu and choose **Custom repositories**.
2. Add `https://github.com/rickboy/ha-power-branch-card` with the type **Dashboard**.
3. Install **Power Branch Card**, then refresh your browser.

### Manual

1. Copy `ha-power-branch-card.js` to `config/www/`.
2. Add `/local/ha-power-branch-card.js` as a **JavaScript module** under **Settings > Dashboards > three-dot menu > Resources**.
3. Refresh your browser.

## Example

```yaml
type: custom:power-branch-card
home: sensor.house_load
solar:
  entity: sensor.solar_power
grid:
  entity: sensor.grid_power
  positive: import
battery:
  entity: sensor.battery_power
  positive: charge
  state_of_charge: sensor.battery_level
devices:
  - name: Aircon
    entity: sensor.aircon_power
    icon: mdi:air-conditioner
  - name: Office              # no entity, so it shows the total of its children
    icon: mdi:desktop-tower-monitor
  - name: PC
    entity: sensor.pc_power
    parent: Office
  - name: Monitor
    entity: sensor.monitor_power
    parent: Office
```

## Options

| Option | Default | Description |
|---|---|---|
| `home` | required | Sensor for total house load |
| `solar` | none | `entity`, plus optional `name` and `icon` |
| `grid` | none | As above, plus `positive`: `import` (default) or `export` |
| `battery` | none | As above, plus `positive`: `charge` (default) or `discharge`, and `state_of_charge` |
| `devices` | none | List of devices, see below |
| `untracked` | `true` | Show the load your devices don't explain |
| `title` | none | Card title |
| `max_power` | `8000` | Watts at which dots reach full speed |
| `slowest` | `1.5` | Seconds for a dot to travel its line near 0 W |
| `fastest` | `0.375` | Seconds for a dot to travel its line at `max_power` or above |

### Devices

| Option | Description |
|---|---|
| `entity` | Power sensor. Optional if the device has children. |
| `name` | Label. Defaults to the sensor's name. Needed if other devices use this one as a parent. |
| `icon` | Any `mdi:` icon |
| `color` | Any CSS colour. YAML only. |
| `parent` | `name` of the device this one sits under. Leave out to branch from Home. |

Sensors can report W, kW or MW.

## If the numbers look wrong

- **Power flows the wrong way:** change `positive` on the grid or battery.
- **Untracked is too low:** a device may be counted twice. If one sensor already includes another, make the second its child.
- **Untracked jumps around:** your sensors update at different times. This settles by itself.

## Limits

- Grid and battery each need one signed sensor. If you have separate import and export sensors, combine them with a template helper.
- Your sensors show totals, not where each watt went, so the card works out the split between solar, battery and grid. It uses the same order as Power Flow Card Plus and Home Assistant's Energy dashboard: solar charges the battery first, then exports, then supplies the home.

## Development

Open `demo.html` in a browser to see the card with made-up data. Add `?light` for the light theme.

## Credits

The look is inspired by [Power Flow Card Plus](https://github.com/flixlix/power-flow-card-plus) by flixlix. The code is written from scratch with Claude.

Provided as is, under the [MIT licence](LICENSE).
