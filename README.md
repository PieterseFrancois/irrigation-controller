# irrigation-controller

A self-contained irrigation controller for a multi-zone system with up to 32 solenoid outputs. The controller hosts its own web interface, so it works without Home Assistant, a cloud service or any external server.

It supports one or two water sources, each switched automatically by an output or set up as manual, with an optional safeguard that stops both sources running at once unless you deliberately override it. Build weekly or one-off schedules, set how many zones may water together, and watch live activity from a dashboard or a site map of your garden. History can show litres (if a flow meter is configured) and minutes per source and per zone.

The interface is designed for phone, tablet and desktop, with a green glass theme, large touch targets and clear status wording, so state is never shown by colour alone.

## How it is built

- **Firmware:** [ESPHome](https://esphome.io) on the ESP-IDF framework, with a custom component built on the ESPHome `sprinkler` component.
- **Web interface:** Preact, TypeScript, Vite and Tailwind CSS. It is built into a single compressed page that is embedded in the firmware and served by the controller itself.
- **Live updates:** a JSON REST API for commands and snapshots, plus a Server-Sent Events stream for live state. Third parties can subscribe to the stream and pull finished runs by cursor.
- **Data:** the controller stores its own settings, schedules and history. Runs are kept for 30 days and then rolled up into monthly and yearly totals. Anyone who wants longer or more detailed history collects it from the API.
- **Network:** Wi-Fi, with credentials set in the firmware configuration for now.

## Hardware

The project is not tied to one board. It should run on any microcontroller that can run the firmware, with outputs provided by any method that ESPHome supports.

- **Microcontroller:** an ESP32-family chip running ESPHome with ESP-IDF, with enough flash for the firmware, the embedded interface and a data partition. PSRAM is recommended.
- **Outputs:** each zone and water source is an ESPHome switch, so native GPIO pins, I2C expanders (such as the MCP23017 or PCF8574), shift registers or any other supported output platform will work. Relay polarity is configurable.
- **Flow meters (optional, later):** pulse inputs on native GPIO pins, not on an I/O expander.
- **Real-time clock (optional, later):** for timestamps when the network is down.

The reference controller used during development is an ESP32-S3 (16 MB flash, 8 MB octal PSRAM) with two MCP23017 expanders driving active-low relay boards. Its details will be in the final documentation as one example, not as a requirement.

## Status

Early planning. The interface design is finished and the architecture is agreed. Firmware and interface code are not written yet.

## Licence

The interface (`ui/`) is MIT. The firmware (`firmware/`) is GPL-3.0-or-later. See [LICENSE.md](LICENSE.md).
