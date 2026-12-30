# Changelog

## 1.4.0

- Several solar arrays: list them under `solar.sources` and each gets its own circle and line above Solar.
- Choose your own colour for any circle except Untracked, in the visual editor or with `color`. A chosen colour replaces the split ring on Home or Grid.

## 1.3.0

- While exporting, the Grid circle is coloured by how much comes from solar and how much from the battery. It was purple before.
- Tap, hold and double-tap actions for every circle except Untracked.
- Devices can show **Unplugged** with a dashed line, using a `connected` sensor.
- New `fill: true` setting tints the circles.

## 1.2.0

- Moving dots use much less CPU. They also stop on unused lines, when the card is off screen, and when you leave the dashboard.
- New `animate: false` setting turns the dots off.

## 1.1.0

- Grid and battery can use separate sensors for each direction: `import` and `export`, `charge` and `discharge`.
- The Home circle is coloured by how much of its power comes from solar, battery and grid.
- If both directions are active at once, both are shown.
- Existing configurations work unchanged.

## 1.0.0

First public release.
