# Credits and Licenses

ORBITAL is built on open-source software. Every library and font below is free to use under the license listed, and all of them are bundled into the app, so it runs offline.

All 3D models, textures, the logo and the circuit simulation are made in this project's own code. No images or models were downloaded from other sources.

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

## Fonts

Bundled through [Fontsource](https://fontsource.org), all under the SIL Open Font License 1.1.

| Font | Used for |
| --- | --- |
| Barlow and Barlow Condensed | Headings and body text |
| IBM Plex Mono | Meter readings and numbers |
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
