# Power Branch Card

A live power flow card for Home Assistant with no limit on the number of devices branching off Home. Devices can be grouped under other devices.

![Day and night examples in the dark theme](images/dark.png)

It follows your theme, light or dark: [light theme example](images/light.png).

- Any number of devices, nested to any depth
- Several solar arrays, each with its own circle
- An **Untracked** node for the load your devices don't explain
- The Home circle's colours show how much of its power comes from solar, battery and grid
- The Grid circle does the same for exports, split between solar and battery
- Tap, hold and double-tap actions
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

If your grid or battery has a separate sensor for each direction, use those instead:

```yaml
grid:
  import: sensor.grid_import_power
  export: sensor.grid_export_power
battery:
  charge: sensor.battery_charge_power
  discharge: sensor.battery_discharge_power
  state_of_charge: sensor.battery_level
```

If you have more than one solar array, list them. Each gets a circle above Solar:

```yaml
solar:
  sources:
    - name: North
      entity: sensor.north_roof_power
    - name: West
      entity: sensor.west_roof_power
```

![Three solar arrays above the Solar circle](images/arrays.png)

## Options

| Option | Default | Description |
|---|---|---|
| `home` | required | Sensor for total house load |
| `solar` | none | One sensor as `entity`, or a list of arrays as `sources`. Plus optional `name`, `icon` and `color`. |
| `solar.sources` | none | Each array takes `entity`, plus optional `name`, `icon`, `color` and [actions](#actions). Solar shows their total, or the `entity` reading if you set both. |
| `grid` | none | One signed sensor as `entity`, or separate `import` and `export` sensors. Plus optional `name`, `icon` and `color`. |
| `grid.positive` | `import` | For `entity` only: what a positive reading means, `import` or `export` |
| `battery` | none | One signed sensor as `entity`, or separate `charge` and `discharge` sensors. Plus optional `state_of_charge`, `name`, `icon` and `color`. |
| `battery.positive` | `charge` | For `entity` only: what a positive reading means, `charge` or `discharge` |
| `devices` | none | List of devices, see below |
| `home_color` | none | Colour for the Home circle, instead of the split ring |
| `untracked` | `true` | Show the load your devices don't explain |
| `title` | none | Card title |
| `animate` | `true` | Show moving dots. Set to `false` on slow devices. |
| `fill` | `false` | Tint the inside of each circle |
| `max_power` | `8000` | Watts at which dots reach full speed |
| `slowest` | `1.5` | Seconds for a dot to travel its line near 0 W |
| `fastest` | `0.375` | Seconds for a dot to travel its line at `max_power` or above |

### Devices

| Option | Description |
|---|---|
| `entity` | Power sensor. Optional if the device has children. |
| `name` | Label. Defaults to the sensor's name. Needed if other devices use this one as a parent. |
| `icon` | Any `mdi:` icon |
| `color` | See [Colours](#colours) |
| `parent` | `name` of the device this one sits under. Leave out to branch from Home. |
| `connected` | Sensor that says if the device is plugged in, such as a car charger's `binary_sensor`. When it's off and no power is flowing, the card shows **Unplugged** and a dashed line. |
| `tap_action` | See [Actions](#actions) |

Sensors can report W, kW or MW. Separate direction sensors should read zero or above, and they take priority if `entity` is also set.

### Colours

Set `color` on `solar`, `grid`, `battery`, a device or a solar array, and `home_color` for Home. You can pick one in the visual editor. In YAML, use a Home Assistant colour name such as `teal`, any CSS colour, or `[r, g, b]`. Put hex colours in quotes:

```yaml
home_color: teal
grid:
  entity: sensor.grid_power
  color: "#e91e63"
```

- A colour on Home or Grid replaces the split ring. Hover over the circle to still see the percentages.
- A colour on Battery is used for both charging and discharging.
- The colour of Solar, Grid or Battery is also used for its line to Home and its share of the split rings.

### Actions

A tap opens the sensor's details. To change that, add `tap_action`, `hold_action` or `double_tap_action` to a device, `solar`, `grid` or `battery`. They work like the [actions on Home Assistant's own cards](https://www.home-assistant.io/dashboards/actions/). Hold and double-tap are YAML only.

A power sensor can't be toggled, so add the `entity` to act on:

```yaml
devices:
  - name: TV
    entity: sensor.tv_power
    tap_action:
      action: toggle
      entity: switch.tv
      confirmation: true
    hold_action:
      action: more-info
```

For actions on Home, write it as an object:

```yaml
home:
  entity: sensor.house_load
  tap_action:
    action: navigate
    navigation_path: /energy
```

## If the numbers look wrong

- **Power flows the wrong way:** change `positive` on the grid or battery.
- **Untracked is too low:** a device may be counted twice. If one sensor already includes another, make the second its child.
- **Untracked jumps around:** your sensors update at different times. This settles by itself.

## Limits

- Your sensors show totals, not where each watt went, so the card works out the split between solar, battery and grid. It uses the same order as Power Flow Card Plus and Home Assistant's Energy dashboard: solar charges the battery first, then exports, then supplies the home.

## Development

Open `demo.html` in a browser to see the card with made-up data. Add `?light` for the light theme.

## Credits

The look is inspired by [Power Flow Card Plus](https://github.com/flixlix/power-flow-card-plus) by flixlix. The code is written from scratch with Claude.

Provided as is, under the [MIT licence](LICENSE).
