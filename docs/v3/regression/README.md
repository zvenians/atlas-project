# ATLAS 3.0.0 follow-up regression record

Source `origin/main` remained at `fd0c58bc0c5c79d3b39e0a598081556efa7066a3`. [Draft PR 10](https://github.com/zvenians/atlas-project/pull/10) includes the changes. Production was left unchanged. Use the [original evidence](../RESULTS.md) for the baseline and original finding map.

| Finding | Change | Evidence |
|---|---|---|
| P0-03, P1-02 | Fleet capacity and signal filters, sorting and replay selection isolated from live selection | [Offline vehicle](offline-fleet.jpg), [Replay](replay-isolated.jpg) |
| P0-05, P0-10 | Validate backup IDs, references, timestamps, vehicle limits and SHA-256 before replacement. Preserve current state on failure. | [Rejected backup](backup-rejected.jpg), tests/continuity.mjs and tests/controls.mjs |
| P0-06, P1-06 | Kingpin hinge, trailer wheel parenting, axle path interpolation and no carryover of the previous leg distance | 20,902 route samples in tests/3d.test.js check finite angles, fixed hitch and wheel height. [Chase](gpu-0-Kejar.jpg) |
| P0-09, P0-11, P0-12 | Odometer and volume in the inspector, links from incidents, scoped maintenance export, rolling 24-hour chart drilldown | [Deliveries](daily-deliveries.jpg) and tests/continuity.mjs |
| P1-01, P1-03, P1-07 | Localized diagnostics, accessible map labels and contrast, live region, focus and empty date handling, two additional CI scripts | [axe results](access.json), [viewport results](responsive.json) |
| P1-05 | Real GPU samples and recovery tests | [Hardware](hardware.json), [WebGL lifecycle](road.json) |

## Measurement scope

At `c069f5b`, Edge 159 on Intel UHD Graphics D3D11 and Core i3-1315U at 1440 × 900 initialized the road view in 296 ms. Ten three-second Follow and Chase samples covered five classes and measured 39.3 to 58.3 rendered frames per second. No road canvas remained after leaving the map. These figures describe the sampled environment. Some tests ran concurrently. The [workflow](workflow.json), [interaction](interactions.json) and [responsive](responsive.json) runs used the same build. [Control checks](controls.json) were rerun with the actual exported filename after a failed attempt with Playwright's extensionless temporary path. The corrected test checks restored preferences. Automated axe checks cover 13 initial routes in Indonesian at 1440 and English at 360. A passing scan is limited to the tested states.

At `16fee15` both [push](https://github.com/zvenians/atlas-project/actions/runs/49734293704) and [PR](https://github.com/zvenians/atlas-project/actions/runs/49734301032) checks passed. The Vercel browser run opened the landing page, dashboard and maps, created a draft, marked it ready and verified it after reload. The smaller inset avoids the front wheel in the sampled view. A sign column crossed the truck in an earlier capture. `bdb0e1f` checks both supports against the camera sightline.

## Boundaries

Mobile and tablet checks used emulation. Camera samples and axle tests do not prove collision clearance for every angle. Full WCAG conformance, owner visual approval, complete translation of all technical strings and every possible role, dialog and control combination remain unverified. Replay retains 240 recent fleet frames. The telemetry, delivery evidence and roles are local demo data. Browser storage limits apply. A large lazy 3D chunk still triggers a Vite size warning.

## Additional runtime checks

[15-minute run](soak.ndjson) on c069f5b with SwiftShader at 1440 × 900 recorded 16 observations through 900,046 ms. One canvas remained throughout, with virtual time advancing from 08:00:01 to 08:15:01. The rounded heap reading was 15.2 MB at both ends. This measurement cannot exclude memory leaks. The host also ran other browser workloads during the test.

[Page visibility evidence](lifecycle.json) on bdb0e1f was captured on Windows Edge using tests/visibility.mjs. The browser navigated away for 2.7 seconds and returned from its back-forward cache. Both the hidden and visible events showed frame 35 and 08:00:04 WITA. Rendering resumed and three Analytics to Map round trips had zero and one canvas respectively. Switching Playwright tabs alone produced no visibility event in this environment. The test exercised native browser history instead. The [local road view](inset.jpg) shows the resized inset.

Preview screenshots here were taken against 16fee15. The live PR checks and preview follow the current branch. [Earlier follow view](gpu-0-Ikuti.jpg) shows why the inset was reduced.
