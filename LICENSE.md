# Licensing

This repository uses two licences, split by folder.

| Folder | Licence | File |
|---|---|---|
| `ui/` | MIT | [ui/LICENSE](ui/LICENSE) |
| `firmware/` | GPL-3.0-or-later | [firmware/LICENSE](firmware/LICENSE) |

## What this means

- **UI components (`ui/`)** can be reused freely, including in closed-source products, as long as the MIT notice is kept.
- **Firmware (`firmware/`)** is GPL-3.0-or-later. Anyone who distributes the firmware, for example on a device they sell, must make the full source of that firmware available to the recipients under the GPL. Commercial use and sale are allowed.
- **The built firmware binary is always GPLv3.** ESPHome's C++ runtime is GPLv3, so any binary built with it is GPLv3 when distributed. The UI is embedded in that binary, so the UI source must be provided along with the firmware source when you ship a device.

Each source file carries an SPDX header, for example `SPDX-License-Identifier: MIT` or `SPDX-License-Identifier: GPL-3.0-or-later`.

Third-party packages keep their own licences. A generated third-party notices list is planned and will feed the Licences screen in the app.
