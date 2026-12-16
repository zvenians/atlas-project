# ATLAS 3.0.0 control inventory

The table groups repeated row controls by action. W is tests/browser-smoke.mjs, R is responsive.mjs, G is road.mjs, T is touch.mjs and D is domain.test.js. C is controls.mjs and I is interactions.mjs. A navigation check only verifies the destination.

| Screen | Interaction and expected result | Coverage |
|---|---|---|
| Landing | Language changes labels. Product, Case study and About open dialogs. Launch opens the workspace. Tour advances, goes back or closes. | W, R |
| Landing | Motion stops the live scene. Tour Finish closes the walkthrough. | G, C |
| Shell | Sidebar changes hash, browser Back restores page. Menu reveals mobile links. Clock pauses, advances and changes multiplier. | W, R, D |
| Shell | Global search opens the selected entity. Bell opens unresolved incidents. Persona shortcut opens preferences. | C |
| Overview | Range recalculates statistics. New shipment opens the shared form. | W, I |
| Overview | 2D and 3D open map. Refresh remounts preview. Priority and history navigate to scoped records. | C, I |
| Map | Markers select trucks. Fit fleet, route and vehicle change bounds. Layers toggle overlays. Follow without WebGL preserves geographic map. | W |
| Map | Select vehicle, Operator, Overview, Follow, Chase, Side, Front, context retry and route inset. | G |
| Map | Zoom, pan, orbit, expand, street/satellite, retry tiles, filters, sheet drag and keyboard toggle. | C, I |
| Fleet | Search, select vehicle, cargo grid, telemetry, trip list, IoT samples, service and scenario controls. | W, T, D |
| Fleet | Fixture protocol and linked shipment/map/alert navigation. | C, I |
| Shipments | New, save, view, edit, search, select, mark ready, export and import preview with valid-row merge. | W, D |
| Shipments | Sort, paginate, status/date/hub/vehicle filters, hold, release, cancel, template. | C |
| Dispatch | Select orders, rank, preview, approve, conflict and capacity guards. | W, D |
| Dispatch | Manual radio override and cancel before driving. | C, D |
| Trips | Search, load, depart, advance virtual time, unload, sign, clear, confirm, queue, retry, inspect proof. | W, T |
| Trips | Date, phase and linked map. | C |
| Alerts and Rules | Acknowledge, resolve with note, create, edit and delete rule. | W, D |
| Alerts and Rules | Filters, history, scope selectors and linked map or trip. | C, I |
| Analytics | Period selector and computed reports. | W |
| Analytics | Hub drilldown, status drilldown, data downloads, vehicle links, compaction confirmation. | C, I |
| Replay | Step and play snapshots. | W, D |
| Replay | Refresh, scrub, speed, pause and frame picker. | C |
| Audit | Search for persisted workflow by trip. | W |
| Audit | Actor, date, export. | C |
| Settings | Driver, Customer, Auditor, Tenant Admin, language and reload. | W, T |
| Settings | Other personas, compact density, quality, motion, tour, backup, import, reset and attribution links. | C, I except external destinations |
| Fleet | Minimum capacity, signal and sort selectors change the vehicle list. Empty signal filter results clear when the filter is reset. | continuity.mjs |
| Analytics | Export service records for filtered fleet. Open a daily delivery count and check the shipment count. | continuity.mjs |
| Replay | Pick a recorded vehicle and check live selection is unchanged. | continuity.mjs |
| Settings | Reject invalid fleet capacity and corrupted signature hash. Reload to check previous data. | continuity.mjs |
| Shipments | Clear time, attempt invalid save, Escape restores focus, history Back and Forward. | continuity.mjs |
| Dispatch | Empty selection disables ranking with explanatory title. | continuity.mjs |
| Alerts | Open associated shipment IDs from an incident. | I checks the linked shipment ID and exact row count. |
