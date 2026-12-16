# ATLAS 3.0.0 verification record

See [the follow-up implementation and regression evidence](regression/README.md) for subsequent changes.

Source was origin/main at fd0c58bc0c5c79d3b39e0a598081556efa7066a3. The implementation runs on [codex/atlas-overhaul](https://github.com/zvenians/atlas-project/pull/10). The last application commit for this report is d415dfd7c696237b4fb9a8dee98169f328571e9d. The [Vercel preview](https://atlas-project-git-codex-5b9c9b-simatupangkevin9-5900s-projects.vercel.app) uses project authentication. Production was left in place.

## Evidence

| View | Before | After |
|---|---|---|
| Landing | [1440](before-1440-landing.jpg) · [390](before-390-landing.jpg) | [GPU](gpu-landing.jpg) · [390](after-390-landing.jpg) |
| Overview | [1440](before-1440-overview.jpg) · [390](before-390-overview.jpg) | [GPU](gpu-overview.jpg) · [390](after-390-overview.jpg) |
| Map | [1440](before-1440-map.jpg) · [390](before-390-map.jpg) | [GPU](gpu-map.jpg) · [390](after-390-map.jpg) · [No WebGL](fallback.jpg) |
| Road | The baseline failed without WebGL | [Follow](gpu-0-Ikuti.jpg) · [Chase](gpu-0-Kejar.jpg) · [Mobile](road-mobile.jpg) · [Inspector](mobile-inspector.jpg) |
| Delivery | Legacy-only controls did not expose this path in the primary shell | [CSV](csv.jpg) · [Proposal](proposal.jpg) · [Trip](committed.jpg) · [Fault](signal.jpg) · [Resolution](resolved.jpg) · [Touch](touch.jpg) · [Delivery](delivered.jpg) |

The before series uses the source archive with WebGL and third-party requests disabled. The matching after series uses the built app with external imagery blocked and reduced motion enabled. Each size has landing, overview and map captures. The 1440 and 390 after series includes all operational pages. Images show the viewport, including content that may require scrolling. The gpu series uses Edge with imagery available. The preview series was taken from the protected branch in an isolated browser profile.

## Tests and findings

[37 passing Node tests](unit.txt) include retained route, geometry, quality, simulation and CSV contracts. The original checks for inline scripts and legacy globals were replaced by module and browser tests. The [control inventory](CONTROLS.md) groups shared actions. The browser scripts exercise user interactions with selection and downloads. Some tests assert the end of the workflow rather than every individual change. The number of logged steps is not a percentage of controls covered.

| Finding | Implementation | Evidence |
|---|---|---|
| P0-01, P1-06 | Local route projection, optional street and satellite tiles, lazy road renderer, context loss recovery, generated still | [Fallback](fallback.jpg), [GLB failure](glb-fallback.jpg), [WebGL](road.json) |
| P0-02, P1-02 | Hash routing, integrated modules, tour, expanded map and bounds | [Controls](controls.json), [responsive navigation](responsive.json) |
| P0-03 | Layer toggles, class and hub filters, route fit, separated marker overlaps, inspector | [Interactions](interactions.json), [fit](fit.jpg) |
| P0-04 to P0-07 | Canonical IDs, virtual-second integration, bounded frames and IndexedDB, CSV preview | [Unit results](unit.txt), [workflow](workflow.json) |
| P0-08 | Capacity, maintenance, window, compatibility, LTL and connected legs. Each leg has its own pickup and proof | [Proposal](proposal.jpg), [unit results](unit.txt) |
| P0-09 | Selected mock device, reefer, service, protocol illustration, load estimate | [Fleet](after-1440-fleet.jpg), tests/touch.mjs |
| P0-10 | Pointer signature and SHA-256 over PNG, outbox reload and retry, duplicate guard | [Signature](signature.jpg), [hash and transaction IDs](workflow.json) |
| P0-11 | Rule scope and threshold, open, acknowledge and resolve with notes | [Resolved](resolved.jpg), [rule scope interactions](interactions.json) |
| P0-12 | Data-derived reports, incident hub layer, scoped drilldown, exports and compaction | [Analytics](after-1440-analytics.jpg), [controls](controls.json) |
| P1-01, P1-03 | ID and EN interface, role-dependent navigation and commands, responsive styles | [Settings](after-390-settings.jpg), [responsive](responsive.json) |
| P1-04, P1-05 | Vue components, typed domain, local font and CSS, lazy Three.js, WebGL disposal | [Hardware](hardware.json), [15-minute trace](soak.ndjson) |
| P1-07 | Pinned npm lockfile and CI for main, implementation branches and PRs | [Actions](https://github.com/zvenians/atlas-project/pull/10/checks) |

The primary local run created S-9DA0E531, dispatched T-4E7526F0, drove on the corridor, acknowledged and resolved a signal incident, unloaded, collected a signature, queued proof, reloaded, retried and recomputed SHA-256 independently. The shipment showed DELIVERED and the audit trail showed the trip. Other runs tested keyboard, pointer, touch, role switching, backup/restore, maintenance and temperature injection. The [preview check](preview-shipments.jpg) launches the demo, opens the geographic and road maps and creates a draft, marks it ready and checks the state after reload. Data is fictional and local to the test profile.

## Measurement conditions

The long-run, cold-load, hardware and responsive captures used 841edd3 on Windows with an Intel Core i3-1315U. Subsequent changes in d415dfd covered sheet dragging, scoped reports, replay timing, audit details, outbox errors and small interaction fixes. They did not change the road renderer. The local workflow, controls, touch and additional interactions were rerun on d415dfd.

- [Cold load](cold.json) used fresh Chromium contexts, one local HTTP server implementation with no compression, external requests blocked, WebGL off and reduced motion. At 1440 × 900, the median load event across three runs changed from 1063.6 ms to 432.6 ms. The median first contentful paint changed from 648 ms to 128 ms. Initial JS transfer changed from 3,772,872 to 184,275 bytes. Two baseline mobile runs returned an incomplete zero load entry, so no mobile speedup is inferred. This test excludes 3D loading.
- [Hardware](hardware.json) used Edge 159 at 1440 × 900 with ANGLE Intel UHD Direct3D 11. After visiting landing, Follow mounted in 436 ms. Ten separate three-second samples across five classes produced 47.7–58.8 rendered frames/s. RAF p95 ranged from 20.4 to 29.6 ms. The sampled frames used 96–455 calls and 9,850–16,636 triangles. JS heap samples ranged from 17.5 to 44.0 MB. Zero canvases remained after navigating to Audit.
- [Software WebGL](road.json) used Chromium with SwiftShader, separately from hardware. One three-second interval produced 102 draws with RAF p95 of 33.2 ms. The engine chunk was 848 kB minified, about 217 kB gzipped. Vite reports a large-chunk warning. The renderer is loaded on demand and excluded from reduced-motion landing.
- [Soak](soak.ndjson) ran for 900,014 ms in SwiftShader. Each of the 16 observations had one canvas. The virtual clock moved from 08:00:00 to 08:15:00. Distance advanced from 1,538.61 to 11,282.74 m. Chromium reported a rounded heap value of 15.2 MB at both ends. This is not a precise allocation or leak measurement.
- [Responsive results](responsive.json) cover Chromium at seven sizes and Firefox 162 at two sizes. The test found no horizontal document overflow or uncaught exceptions. View times include interaction and a fixed 160 ms settle period. External requests were deliberately blocked. A Firefox zero load timing is unavailable data. These runs overlapped other local tests and are not isolated benchmarks.

## Remaining limits

The scenery is procedural. Camera samples do not prove all bends and clearances, trailer physics or visibility for every class. The 3D modes show a local road window. The fleet-wide map is geographic 2D. Mobile devices were emulated. Full WCAG compliance, bilingual coverage for every diagnostic and every control combination have not been independently certified. There is no physical telemetry, cloud outbox, server authentication, actual traffic feed or proof of real delivery. The dispatch heuristic does not position vehicles across unrelated origins. Replay stores up to 240 fleet snapshots, not a full reconstruction of every domain record. Local audit history and proof storage remain subject to browser quota. Historical v4 evidence and legacy test scripts reference the previous UI and are not release evidence for this build.
