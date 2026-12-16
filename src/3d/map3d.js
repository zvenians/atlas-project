// Copyright © 2026 Kevin Oloan Simatupang. All rights reserved.
/**
 * Geographic projection helper to map [lng, lat] around Balikpapan to 3D scene coordinates.
 * Center is around [116.83, -1.22] (Somber / Balikpapan center).
 */
const CENTER_LNG = 116.83;
const CENTER_LAT = -1.22;
const SCALE_X = 1400; // units per degree longitude
const SCALE_Z = -1400; // units per degree latitude (inverted for North-up)

export function geoTo3D(lng, lat) {
  return {
    x: ((lng - CENTER_LNG) * SCALE_X) || 0,
    z: ((lat - CENTER_LAT) * SCALE_Z) || 0
  };
}
