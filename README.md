# ATLAS 3.0.0

ATLAS is a browser-local Balikpapan freight simulation by ksyncode. Use Node 24 and npm. Run `npm ci` and `npm run dev`. For a production build use `npm run build` and `npx vite preview`. Serve over HTTPS or localhost for Web Crypto. The production output is dist.

## Try a delivery

1. Launch the demo as Tenant Admin. EN switches the interface to English.
2. Create a shipment from Kariangau to KM 13, select its draft and mark it ready. The default window is two hours in virtual WITA.
3. Dispatch ranks local vehicles. Select that shipment and approve an eligible truck. Capacity is checked per leg. Shipments on one corridor share a load and destination proof. Contiguous corridors become sequential pickup and delivery legs. The heuristic uses payload fit, route distance and time including a three-minute handling estimate per order. It does not model repositioning from distant hubs.
4. In Trips, load and drive. Use the five-minute advance to move the whole simulation until the selected truck arrives. On Fleet, TRK-003 supports the temperature fault. Set the scenario back to Normal, acknowledge the alert and record its resolution.
5. Unload, enter a fictional recipient and sign. In offline simulation, submit to the local outbox, reload, disable offline simulation and retry. SHA-256 covers the PNG bytes. No location or identity is externally verified.
6. Inspect Analytics, Replay and Audit. Replay samples are recorded every five simulated seconds, up to 240 frames. Manual compaction keeps 12 frames and summarizes the older interval. The trip and incident history is independent of the frame buffer.

## Data and boundaries

- Vue, TypeScript and Vite provide one hash-routed application. The legacy hash redirects to the first permitted page. The active simulator and dispatch lifecycle live in src/domain.ts. src/store.ts owns IndexedDB, preferences and the single simulation interval. src/Geo.vue owns the Leaflet map and lazy Three.js adapter.
- There is no physical IoT, authentication, real traffic, cloud sync or server ledger. Simulated roles demonstrate local UI and command restrictions. Driver is mapped to TRK-001 and Customer to Demo A. Use fictional information only. Administrator JSON backups include signatures. Keep backups private. Clear the demo using Settings → Reset.
- The clock stops in hidden tabs. Change speed prospectively or pause and step one second. A signal fault holds the last fix. With no WebGL, the interactive route map remains usable. External imagery is optional. Faults and support for simulated packets are illustrative.
- CSV imports accept up to 256 KiB and 1,000 records. Download the template for field names. Origins and destinations must match corridor keys. Time fields are milliseconds since the epoch. Import accepts drafts only. Other states require operational history and are rejected in the preview. Existing IDs are preserved. Only drafts and ready shipments can be edited, held or cancelled.
- The map uses the committed [OpenStreetMap](https://www.openstreetmap.org/copyright) corridor coordinates and hubs. Street tiles are from OpenStreetMap and satellite imagery from Esri World Imagery. Delivery positions and all local road scenery, warehouse stacks and vehicles are simulated. The landing still was rendered from the project scene. TRK-004 can use [Cesium Milk Truck](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMilkTruck), Cesium, CC BY 4.0, scaled and placed in the simulated scene. Inter is supplied locally through Fontsource. Earlier evidence under docs describes previous builds.

## Verification

Run `npm run check`, `npm run lint`, `npm test` and `npm run build`. Install browsers with `npx playwright install chromium firefox`. Run `npm run e2e`, `node tests/access.mjs`, `node tests/continuity.mjs`, `node tests/controls.mjs`, `node tests/interactions.mjs`, `node tests/touch.mjs`, `node tests/responsive.mjs`, `node tests/road.mjs` and `node tests/soak.mjs`. Browser scripts serve the built files on localhost. The soak takes 15 minutes. On Windows, tests/hardware.mjs uses ANGLE D3D11 when available. For cold comparisons pass a directory containing a git archive of fd0c58b to tests/cold.mjs. The optional tests/preview.mjs checks the protected branch URL using a project-scoped Vercel development token. With the project linked, invoke it via `vercel env run -- node tests/preview.mjs`. Browser evidence defaults to artifacts/browser. See [the follow-up regression results](docs/v3/regression/README.md) and [the verification record](docs/v3/RESULTS.md) for coverage and limitations.
