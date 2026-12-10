# Credits and Licenses

ORBITAL is built on open-source software. Every library and font below is free to use under the license listed, and all of them are bundled into the app, so it runs offline.

All 3D models, textures, the logo and the circuit simulation are made in this project's own code. The one exception is the optional VR mode, which shows the standard VR controller and hand models listed below.

## Libraries

| Package | Version | License | What it does in ORBITAL |
| --- | --- | --- | --- |
| [React](https://react.dev) and React DOM | 19.3.1 | MIT | Builds the screens and panels |
| [three.js](https://threejs.org) | 0.187.0 | MIT | Draws the 3D station |
| [@react-three/fiber](https://github.com/pmndrs/react-three-fiber) | 9.8.2 | MIT | Connects three.js to React |
| [@react-three/drei](https://github.com/pmndrs/drei) | 10.7.9 | MIT | Ready-made 3D helpers (lighting setup, performance monitor) |
| [@react-three/postprocessing](https://github.com/pmndrs/react-postprocessing) | 3.2.2 | MIT | Glow and color effects on the 3D view |
| [postprocessing](https://github.com/pmndrs/postprocessing) | 6.39.6 | Zlib | The effects engine underneath |
| [zustand](https://github.com/pmndrs/zustand) | 5.1.0 | MIT | Stores mission progress and settings |
| [@react-three/xr](https://github.com/pmndrs/xr) | 6.6.32 | MIT | Optional VR mode: headset sessions, controllers and pointing |
| [IWER](https://github.com/meta-quest/immersive-web-emulation-runtime) and its DevUI | 2.9.2 / 1.1.2 | MIT | The VR headset emulator, for computers with no headset |
| [troika-three-text](https://github.com/protectwise/troika) | 0.52.5 | MIT | Sharp text inside VR |

## VR controller and hand models

The optional VR mode shows the Meta Quest Touch Plus controller and generic hand models from [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles) (`@webxr-input-profiles/assets` 1.0.20, MIT License, copyright 2019 Amazon). They are copied into `public/xr-profiles` with the license, so VR works offline.

## Fonts

Bundled through [Fontsource](https://fontsource.org), all under the SIL Open Font License 1.1.

| Font | Used for |
| --- | --- |
| Barlow and Barlow Condensed | Headings and body text |
| IBM Plex Mono | Meter readings and numbers |
| IBM Plex Sans (Greek letters only) | The Ω symbol in VR text |
| Atkinson Hyperlegible, by the Braille Institute | The easy-read font in Accessibility settings |

## Development tools (not shipped in the app)

| Tool | License | Used for |
| --- | --- | --- |
| [Vite](https://vite.dev) | MIT | Builds and serves the app |
| [TypeScript](https://www.typescriptlang.org) | Apache 2.0 | Type checking |
| [Vitest](https://vitest.dev) | MIT | Unit tests |
| [Playwright](https://playwright.dev) | Apache 2.0 | End-to-end tests in a real browser |

## AI assistance

See [AI_ASSISTANCE.md](AI_ASSISTANCE.md) for how AI was used in development.
