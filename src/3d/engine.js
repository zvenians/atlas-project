// Copyright © 2026 Kevin Oloan Simatupang. All rights reserved.
import * as T from "../vendor/three.module.js";
import {
  createTruckMesh,
  VEHICLE_TYPES,
  loadHeroGLBTruck,
} from "./vehicles.js";
import { trailerYaw, getRouteWindow, ROUTES } from "./routes.js";
import { createAdaptiveQualityController } from "./quality.js";
const _engineTextureCache = new Map();

function getHighwayGantrySignTexture(THREE) {
  if (typeof document === "undefined") return null;
  const key = "gantry-exit-sign";
  if (_engineTextureCache.has(key)) return _engineTextureCache.get(key);

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#047857";
  ctx.fillRect(0, 0, 1024, 384);

  ctx.strokeStyle = "#F8FAFC";
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 1004, 364);
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 976, 336);

  ctx.fillStyle = "#F8FAFC";
  ctx.font = 'bold 32px "Segoe UI", Arial, sans-serif';
  ctx.fillText("TOL BALIKPAPAN - SAMARINDA", 60, 80);

  ctx.fillStyle = "#FACC15";
  ctx.font = 'bold 44px "Segoe UI", Arial, sans-serif';
  ctx.fillText("EXIT KM 13 • KARIANGAU (KKT)", 60, 150);

  ctx.fillStyle = "#F8FAFC";
  ctx.font = 'bold 36px "Segoe UI", Arial, sans-serif';
  ctx.fillText("KAWASAN INDUSTRI KIK • PELABUHAN SEMAYANG", 60, 215);

  ctx.fillStyle = "#93C5FD";
  ctx.font = '600 24px "Segoe UI", Arial, sans-serif';
  ctx.fillText("JALUR UTAMA TRUK KONTAINER & HAZMAT (IKN LOGISTIK)", 60, 265);

  ctx.save();
  ctx.translate(900, 180);
  ctx.fillStyle = "#FACC15";
  ctx.beginPath();
  ctx.moveTo(0, -60);
  ctx.lineTo(40, -10);
  ctx.lineTo(15, -10);
  ctx.lineTo(15, 60);
  ctx.lineTo(-15, 60);
  ctx.lineTo(-15, -10);
  ctx.lineTo(-40, -10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  _engineTextureCache.set(key, tex);
  return tex;
}

function getHighwayServiceSignTexture(THREE) {
  if (typeof document === "undefined") return null;
  const key = "gantry-service-sign";
  if (_engineTextureCache.has(key)) return _engineTextureCache.get(key);

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#1D4ED8";
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = "#F8FAFC";
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = "#F8FAFC";
  ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText("REST AREA KM 13", 40, 65);

  ctx.fillStyle = "#FACC15";
  ctx.font = 'bold 22px "Segoe UI", Arial, sans-serif';
  ctx.fillText("SPBU PERTAMINA 24 JAM", 40, 115);

  ctx.fillStyle = "#F8FAFC";
  ctx.font = '20px "Segoe UI", Arial, sans-serif';
  ctx.fillText("JEMBATAN TIMBANG (WIM)", 40, 155);
  ctx.fillText("DEREK RESMI: 14080", 40, 195);

  const tex = new THREE.CanvasTexture(canvas);
  _engineTextureCache.set(key, tex);
  return tex;
}

function getSpeedLimitSignTexture(THREE) {
  if (typeof document === "undefined") return null;
  const key = "speed-limit-sign";
  if (_engineTextureCache.has(key)) return _engineTextureCache.get(key);

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#F8FAFC";
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#DC2626";
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.arc(128, 128, 107, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#0F172A";
  ctx.font = '900 100px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("60", 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  _engineTextureCache.set(key, tex);
  return tex;
}

function getContainerStackTexture(THREE, colorHex, brandName, code) {
  if (typeof document === "undefined") return null;
  const key = `cont-stack-${colorHex}-${brandName}`;
  if (_engineTextureCache.has(key)) return _engineTextureCache.get(key);

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const hexStr = "#" + (colorHex || 0x006837).toString(16).padStart(6, "0");
  ctx.fillStyle = hexStr;
  ctx.fillRect(0, 0, 512, 256);

  const numFlutes = 32;
  const fluteW = 512 / numFlutes;
  for (let i = 0; i < numFlutes; i++) {
    const fx = i * fluteW;
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.fillRect(fx, 0, fluteW * 0.45, 256);
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.fillRect(fx + fluteW * 0.45, 0, fluteW * 0.1, 256);
  }

  ctx.save();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = 'bold 36px "Segoe UI", Arial, sans-serif';
  ctx.fillText(brandName || "ATLAS", 70, 140);
  ctx.font = "bold 16px monospace";
  ctx.fillText(code || "EISU 894012 3", 70, 175);
  ctx.restore();

  for (let x = 0; x < 512; x += 32) {
    ctx.fillStyle = "#DC2626";
    ctx.fillRect(x, 244, 16, 12);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(x + 16, 244, 16, 12);
  }

  const tex = new THREE.CanvasTexture(canvas);
  _engineTextureCache.set(key, tex);
  return tex;
}

class Road {
  _initTrackingScene(THREE) {
    if (this._trackingScene) return;
    const scene = new THREE.Scene();
    scene.name = "atlas-tracking-scene";

    // 1. Realistic Daylight Sky & Atmospheric Horizon Fog
    scene.background = new THREE.Color(0xc2d7e9);
    scene.fog = new THREE.FogExp2(0xc2d7e9, 0.009);

    // Atmospheric Sky Dome (smooth daylight dome with fog blending)
    const skyGeo = new THREE.SphereGeometry(
      380,
      24,
      16,
      0,
      Math.PI * 2,
      0,
      Math.PI / 2,
    );
    const skyMat = new THREE.MeshBasicMaterial({
      color: 0xaecbdc,
      side: THREE.BackSide,
      fog: false,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.name = "tracking-sky-dome";
    scene.add(skyDome);

    // Natural environmental lighting with sky and ground bounce
    const ambient = new THREE.AmbientLight(0x64748b, 1.4);
    scene.add(ambient);

    const hemiLight = new THREE.HemisphereLight(0x60a5fa, 0x334155, 1.15);
    hemiLight.name = "tracking-hemi-light";
    scene.add(hemiLight);

    const sun = new THREE.DirectionalLight(0xfff1d8, 4.0);
    sun.position.set(-45, 55, 45);
    scene.add(sun);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    fillLight.position.set(-35, 25, -20);
    scene.add(fillLight);

    // Expanded natural terrain ground plane (800x800m)
    const groundGeo = new THREE.PlaneGeometry(800, 800);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x222c24, // Tropical roadside soil & vegetation
      roughness: 0.96,
      metalness: 0.04,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    scene.add(ground);

    // Soft realistic multi-axle ground contact shadow under mounted vehicle
    let shadowTex = null;
    if (typeof document !== "undefined") {
      try {
        const shadowCanvas = document.createElement("canvas");
        shadowCanvas.width = 128;
        shadowCanvas.height = 512;
        const sCtx = shadowCanvas.getContext("2d");
        if (sCtx) {
          sCtx.clearRect(0, 0, 128, 512);

          // 1. Full-rig soft ambient occlusion underneath chassis and container
          const bodyGrad = sCtx.createRadialGradient(64, 256, 12, 64, 256, 160);
          bodyGrad.addColorStop(0, "rgba(0, 0, 0, 0.65)");
          bodyGrad.addColorStop(0.5, "rgba(0, 0, 0, 0.30)");
          bodyGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
          sCtx.fillStyle = bodyGrad;
          sCtx.fillRect(16, 40, 96, 432);

          // 2. Front Steer Axle shadow (z ≈ +6.4, canvas y ≈ 75)
          const steerGrad = sCtx.createRadialGradient(64, 75, 5, 64, 75, 40);
          steerGrad.addColorStop(0, "rgba(0, 0, 0, 0.78)");
          steerGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
          sCtx.fillStyle = steerGrad;
          sCtx.fillRect(16, 40, 96, 70);

          // 3. Tractor Tandem Drive Axles shadow (z ≈ +1.3 to +2.6, canvas y ≈ 200)
          const driveGrad = sCtx.createRadialGradient(64, 200, 8, 64, 200, 52);
          driveGrad.addColorStop(0, "rgba(0, 0, 0, 0.80)");
          driveGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
          sCtx.fillStyle = driveGrad;
          sCtx.fillRect(16, 155, 96, 90);

          // 4. Trailer Tri-Axle Bogie shadow cluster (z ≈ -5.0 to -7.6, canvas y ≈ 440)
          const bogieGrad = sCtx.createRadialGradient(64, 440, 10, 64, 440, 58);
          bogieGrad.addColorStop(0, "rgba(0, 0, 0, 0.85)");
          bogieGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
          sCtx.fillStyle = bogieGrad;
          sCtx.fillRect(16, 385, 96, 110);

          shadowTex = new THREE.CanvasTexture(shadowCanvas);
        }
      } catch {}
    }
    const contactShadowGeo = new THREE.PlaneGeometry(3.6, 16.5);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    this._trackingContactShadow = new THREE.Mesh(
      contactShadowGeo,
      contactShadowMat,
    );
    this._trackingContactShadow.rotation.x = -Math.PI / 2;
    this._trackingContactShadow.position.set(0, 0.02, 0);
    scene.add(this._trackingContactShadow);

    // Realistic procedural asphalt texture with mineral grain noise and dual lane tire wear paths
    let asphaltTexture = null;
    if (typeof document !== "undefined") {
      try {
        const texCanvas = document.createElement("canvas");
        texCanvas.width = 512;
        texCanvas.height = 512;
        const ctx = texCanvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#181E24";
          ctx.fillRect(0, 0, 512, 512);

          // Mineral aggregate speckles
          for (let i = 0; i < 16000; i++) {
            const x = (Math.random() * 512) | 0;
            const y = (Math.random() * 512) | 0;
            const shade = ((Math.random() * 50) | 0) + 20;
            ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 4})`;
            ctx.fillRect(
              x,
              y,
              1 + (Math.random() > 0.8 ? 1 : 0),
              1 + (Math.random() > 0.8 ? 1 : 0),
            );
          }

          // Dual lane tire wear tracks (lanes at ~28% and ~72% width)
          const leftGrad = ctx.createLinearGradient(80, 0, 200, 0);
          leftGrad.addColorStop(0, "rgba(15, 19, 24, 0.0)");
          leftGrad.addColorStop(0.3, "rgba(15, 19, 24, 0.45)");
          leftGrad.addColorStop(0.5, "rgba(25, 30, 36, 0.2)");
          leftGrad.addColorStop(0.7, "rgba(15, 19, 24, 0.45)");
          leftGrad.addColorStop(1, "rgba(15, 19, 24, 0.0)");
          ctx.fillStyle = leftGrad;
          ctx.fillRect(80, 0, 120, 512);

          const rightGrad = ctx.createLinearGradient(312, 0, 432, 0);
          rightGrad.addColorStop(0, "rgba(15, 19, 24, 0.0)");
          rightGrad.addColorStop(0.3, "rgba(15, 19, 24, 0.45)");
          rightGrad.addColorStop(0.5, "rgba(25, 30, 36, 0.2)");
          rightGrad.addColorStop(0.7, "rgba(15, 19, 24, 0.45)");
          rightGrad.addColorStop(1, "rgba(15, 19, 24, 0.0)");
          ctx.fillStyle = rightGrad;
          ctx.fillRect(312, 0, 120, 512);

          asphaltTexture = new THREE.CanvasTexture(texCanvas);
          asphaltTexture.wrapS = THREE.RepeatWrapping;
          asphaltTexture.wrapT = THREE.RepeatWrapping;
          asphaltTexture.repeat.set(1, 16);
        }
      } catch {}
    }

    // Cached PBR materials for route-derived corridor
    const gantryGreenTex = getHighwayGantrySignTexture(THREE);
    const gantryBlueTex = getHighwayServiceSignTexture(THREE);
    const speedLimitTex = getSpeedLimitSignTexture(THREE);

    this._trackingMaterials = {
      road: new THREE.MeshStandardMaterial({
        color: 0x1e252d,
        map: asphaltTexture || null,
        roughness: 0.85,
        metalness: 0.15,
      }),
      dash: new THREE.MeshBasicMaterial({ color: 0xf1f5f9 }),
      fogLine: new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }),
      curb: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 }),
      guardrail: new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.85,
        roughness: 0.25,
      }),
      lampPole: new THREE.MeshStandardMaterial({
        color: 0x475569,
        metalness: 0.7,
        roughness: 0.3,
      }),
      lampHead: new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        emissive: 0x2dd4bf,
        emissiveIntensity: 0.3,
      }),
      warehouse: [
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          roughness: 0.85,
          metalness: 0.25,
        }),
        new THREE.MeshStandardMaterial({
          color: 0x263142,
          roughness: 0.85,
          metalness: 0.25,
        }),
        new THREE.MeshStandardMaterial({
          color: 0x1b2636,
          roughness: 0.85,
          metalness: 0.25,
        }),
      ],
      drain: new THREE.MeshStandardMaterial({
        color: 0x3e4c59,
        roughness: 0.94,
        metalness: 0.08,
      }),
      gantryGreen: new THREE.MeshStandardMaterial({
        color: 0x047857,
        map: gantryGreenTex || null,
        roughness: 0.35,
      }),
      gantryBlue: new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        map: gantryBlueTex || null,
        roughness: 0.35,
      }),
      speedLimit: new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        map: speedLimitTex || null,
        roughness: 0.25,
      }),
    };

    // Dynamic Road Ribbon Group (updated with real route curvature)
    this._trackingRoadGroup = new THREE.Group();
    this._trackingRoadGroup.name = "tracking-curved-road-group";
    scene.add(this._trackingRoadGroup);

    // Dedicated buffer pool for curved road ribbons (Zero per-frame garbage collection)
    const MAX_RIBBON_SAMPLES = 128;
    const createRibbonGeo = (maxPts) => {
      const pos = new Float32Array(maxPts * 2 * 3);
      const norm = new Float32Array(maxPts * 2 * 3);
      const uv = new Float32Array(maxPts * 2 * 2);
      const indices = [];
      for (let i = 0; i < maxPts - 1; i++) {
        const v0 = i * 2,
          v1 = i * 2 + 1,
          v2 = (i + 1) * 2,
          v3 = (i + 1) * 2 + 1;
        indices.push(v0, v2, v1);
        indices.push(v1, v2, v3);
      }
      for (let i = 0; i < maxPts * 2; i++) {
        norm[i * 3 + 1] = 1.0;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
      geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      geo.setIndex(indices);
      geo.setDrawRange(0, 0);
      return geo;
    };

    const createDashesGeo = (maxDashes = 64) => {
      const pos = new Float32Array(maxDashes * 4 * 3);
      const norm = new Float32Array(maxDashes * 4 * 3);
      const indices = [];
      for (let i = 0; i < maxDashes; i++) {
        const v = i * 4;
        indices.push(v, v + 2, v + 1);
        indices.push(v + 1, v + 2, v + 3);
        norm[v * 3 + 1] = 1.0;
        norm[(v + 1) * 3 + 1] = 1.0;
        norm[(v + 2) * 3 + 1] = 1.0;
        norm[(v + 3) * 3 + 1] = 1.0;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
      geo.setIndex(indices);
      geo.setDrawRange(0, 0);
      return geo;
    };

    this._trackingGeos = {
      road: createRibbonGeo(MAX_RIBBON_SAMPLES),
      dash: createDashesGeo(64),
      leftFog: createRibbonGeo(MAX_RIBBON_SAMPLES),
      rightFog: createRibbonGeo(MAX_RIBBON_SAMPLES),
      leftCurb: createRibbonGeo(MAX_RIBBON_SAMPLES),
      rightCurb: createRibbonGeo(MAX_RIBBON_SAMPLES),
      leftGuardrail: createRibbonGeo(MAX_RIBBON_SAMPLES),
      rightGuardrail: createRibbonGeo(MAX_RIBBON_SAMPLES),
      leftDrain: createRibbonGeo(MAX_RIBBON_SAMPLES),
      rightDrain: createRibbonGeo(MAX_RIBBON_SAMPLES),
    };

    this._trackingRoadGroup.add(
      new THREE.Mesh(this._trackingGeos.road, this._trackingMaterials.road),
    );
    this._trackingRoadGroup.add(
      new THREE.Mesh(this._trackingGeos.dash, this._trackingMaterials.dash),
    );
    this._trackingRoadGroup.add(
      new THREE.Mesh(
        this._trackingGeos.leftFog,
        this._trackingMaterials.fogLine,
      ),
    );
    this._trackingRoadGroup.add(
      new THREE.Mesh(
        this._trackingGeos.rightFog,
        this._trackingMaterials.fogLine,
      ),
    );
    this._trackingRoadGroup.add(
      new THREE.Mesh(this._trackingGeos.leftCurb, this._trackingMaterials.curb),
    );
    this._trackingRoadGroup.add(
      new THREE.Mesh(
        this._trackingGeos.rightCurb,
        this._trackingMaterials.curb,
      ),
    );
    this._trackingRoadGroup.add(
      new THREE.Mesh(
        this._trackingGeos.leftGuardrail,
        this._trackingMaterials.guardrail,
      ),
    );
    this._trackingRoadGroup.add(
      new THREE.Mesh(
        this._trackingGeos.rightGuardrail,
        this._trackingMaterials.guardrail,
      ),
    );
    this._trackingRoadGroup.add(
      new THREE.Mesh(
        this._trackingGeos.leftDrain,
        this._trackingMaterials.drain,
      ),
    );
    this._trackingRoadGroup.add(
      new THREE.Mesh(
        this._trackingGeos.rightDrain,
        this._trackingMaterials.drain,
      ),
    );

    // The moving window contains at most 128 samples with two posts every third sample.
    this.posts = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.8, 8),
      this._trackingMaterials.guardrail,
      86,
    );
    this.posts.frustumCulled = false;
    this.posts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.postTransform = new THREE.Matrix4();
    this._trackingRoadGroup.add(this.posts);

    // Object pool for Highway LED Light Poles (20 pre-allocated groups)
    this._trackingPolePool = [];
    const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 8.5, 8);
    const armGeo = new THREE.BoxGeometry(2.2, 0.08, 0.08);
    const lampGeo = new THREE.BoxGeometry(0.6, 0.12, 0.25);
    for (let lp = 0; lp < 20; lp++) {
      const poleGroup = new THREE.Group();
      const pole = new THREE.Mesh(poleGeo, this._trackingMaterials.lampPole);
      pole.position.y = 4.25;
      poleGroup.add(pole);

      const arm = new THREE.Mesh(armGeo, this._trackingMaterials.lampPole);
      arm.position.set(-0.8, 8.5, 0);
      poleGroup.add(arm);

      const lamp = new THREE.Mesh(lampGeo, this._trackingMaterials.lampHead);
      lamp.position.set(-1.8, 8.44, 0);
      poleGroup.add(lamp);

      poleGroup.visible = false;
      this._trackingRoadGroup.add(poleGroup);
      this._trackingPolePool.push(poleGroup);
    }

    // Object pool for Scenery: Realistic Tropical Highway Corridor & Logistics Infrastructure (24 pre-allocated groups)
    this._trackingSceneryPool = [];

    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a20,
      roughness: 0.92,
    });
    const palmFrondMat = new THREE.MeshStandardMaterial({
      color: 0x22542a,
      roughness: 0.88,
    });
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x4a3728,
      roughness: 0.95,
    });
    const gantrySteelMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.8,
      roughness: 0.3,
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.5,
    });
    const gravelMat = new THREE.MeshStandardMaterial({
      color: 0x263238,
      roughness: 0.96,
    });
    const pylonSteelMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.85,
      roughness: 0.25,
    });

    // Pre-create container textures for roadside depot stacks
    const contTexEvergreen = getContainerStackTexture(
      THREE,
      0x006837,
      "ATLAS",
      "EISU 894012 3",
    );
    const contTexMaersk = getContainerStackTexture(
      THREE,
      0x0284c7,
      "ATLAS",
      "MSKU 948120 4",
    );
    const contTexMeratus = getContainerStackTexture(
      THREE,
      0xdc2626,
      "ATLAS",
      "MRTU 410293 8",
    );
    const contTexSpil = getContainerStackTexture(
      THREE,
      0x1d4ed8,
      "ATLAS",
      "SPLU 710928 1",
    );

    const contMaterials = [
      new THREE.MeshStandardMaterial({
        color: 0x006837,
        map: contTexEvergreen || null,
        roughness: 0.45,
        metalness: 0.25,
      }),
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        map: contTexMaersk || null,
        roughness: 0.45,
        metalness: 0.25,
      }),
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        map: contTexMeratus || null,
        roughness: 0.45,
        metalness: 0.25,
      }),
      new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        map: contTexSpil || null,
        roughness: 0.45,
        metalness: 0.25,
      }),
    ];

    for (let sc = 0; sc < 24; sc++) {
      const scGroup = new THREE.Group();
      const variant = sc % 6;

      if (variant === 0) {
        // 1. Overhead Highway Directional Gantry Sign ("Tol Balikpapan-Samarinda / Kariangau Exit")
        scGroup.userData.isGantry = true;

        const colGeo = new THREE.CylinderGeometry(0.2, 0.2, 7.8, 8);
        const colL = new THREE.Mesh(colGeo, gantrySteelMat);
        colL.position.set(-8.5, 3.9, 0);
        scGroup.add(colL);

        const colR = new THREE.Mesh(colGeo, gantrySteelMat);
        colR.position.set(8.5, 3.9, 0);
        scGroup.add(colR);
        scGroup.userData.supports = [colL, colR];

        const beamGeo = new THREE.BoxGeometry(17.6, 0.45, 0.45);
        const beam = new THREE.Mesh(beamGeo, gantrySteelMat);
        beam.position.set(0, 7.6, 0);
        scGroup.add(beam);

        // Green Highway Exit Guide Signboard
        const signGeo = new THREE.BoxGeometry(7.2, 2.4, 0.12);
        const sign = new THREE.Mesh(
          signGeo,
          this._trackingMaterials.gantryGreen,
        );
        sign.position.set(-2.8, 6.2, 0);
        scGroup.add(sign);

        // Blue Rest Area / WIM Service Signboard
        const blueSignGeo = new THREE.BoxGeometry(3.8, 2.2, 0.12);
        const blueSign = new THREE.Mesh(
          blueSignGeo,
          this._trackingMaterials.gantryBlue,
        );
        blueSign.position.set(4.2, 6.2, 0);
        scGroup.add(blueSign);
      } else if (variant === 1) {
        // 2. Tropical Indonesian Roadside Palm Cluster (3 oil palms with curved trunks)
        for (let p = 0; p < 3; p++) {
          const palm = new THREE.Group();
          const pTrunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.22, 0.32, 7.5, 8),
            trunkMat,
          );
          pTrunk.position.y = 3.75;
          palm.add(pTrunk);

          for (let f = 0; f < 8; f++) {
            const frondGeo = new THREE.ConeGeometry(0.8, 4.2, 4);
            frondGeo.rotateX(Math.PI / 3);
            const frond = new THREE.Mesh(frondGeo, palmFrondMat);
            frond.rotation.y = (f * Math.PI) / 4;
            frond.position.y = 7.4;
            palm.add(frond);
          }
          palm.position.set((p - 1) * 5.5, 0, p % 2 ? 3 : -3);
          scGroup.add(palm);
        }
      } else if (variant === 2) {
        // 3. Roadside Intermodal Logistics Container Depot Yard
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(16, 0.1, 10),
          gravelMat,
        );
        pad.position.set(0, 0.05, 0);
        scGroup.add(pad);

        // 4-container stack (2 bottom, 2 top)
        for (let s = 0; s < 4; s++) {
          const cGeo = new THREE.BoxGeometry(2.44, 2.59, 12.19);
          const cMat = contMaterials[(sc + s) % contMaterials.length];
          const container = new THREE.Mesh(cGeo, cMat);
          const col = s % 2;
          const tier = Math.floor(s / 2);
          container.position.set((col - 0.5) * 3.2, tier * 2.65 + 1.35, 0);
          container.castShadow = true;
          scGroup.add(container);
        }

        // Industrial yard floodlight pole
        const floodPole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.14, 9.5, 8),
          gantrySteelMat,
        );
        floodPole.position.set(-6.5, 4.75, 4.2);
        scGroup.add(floodPole);

        const floodLamp = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.25, 0.4),
          this._trackingMaterials.lampHead,
        );
        floodLamp.position.set(-6.5, 9.5, 4.2);
        scGroup.add(floodLamp);
      } else if (variant === 3) {
        // 4. High-Voltage Steel Lattice Power Transmission Pylon (SUTET Kariangau Power 150kV)
        const pylonGroup = new THREE.Group();

        const legH = 18;
        const legGeo = new THREE.CylinderGeometry(0.08, 0.12, legH, 6);
        for (const lx of [-1, 1]) {
          for (const lz of [-1, 1]) {
            const leg = new THREE.Mesh(legGeo, pylonSteelMat);
            leg.position.set(lx * 1.8, legH / 2, lz * 1.8);
            pylonGroup.add(leg);
          }
        }

        const arm1 = new THREE.Mesh(
          new THREE.BoxGeometry(12, 0.35, 0.5),
          pylonSteelMat,
        );
        arm1.position.set(0, 13, 0);
        pylonGroup.add(arm1);

        const arm2 = new THREE.Mesh(
          new THREE.BoxGeometry(9, 0.35, 0.5),
          pylonSteelMat,
        );
        arm2.position.set(0, 17, 0);
        pylonGroup.add(arm2);

        const insGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.4, 8);
        for (const ix of [-5.5, -2.5, 2.5, 5.5]) {
          const ins = new THREE.Mesh(
            insGeo,
            this._trackingMaterials.speedLimit,
          );
          ins.position.set(ix, 12.2, 0);
          pylonGroup.add(ins);
        }

        const pierGeo = new THREE.BoxGeometry(0.8, 0.6, 0.8);
        for (const lx of [-1, 1]) {
          for (const lz of [-1, 1]) {
            const pier = new THREE.Mesh(pierGeo, this._trackingMaterials.curb);
            pier.position.set(lx * 1.8, 0.3, lz * 1.8);
            pylonGroup.add(pier);
          }
        }

        scGroup.add(pylonGroup);
      } else if (variant === 4) {
        // 5. Broad Canopy Acacia Mangium & Albizia Rain Trees (Lush roadside greenery)
        for (let t = 0; t < 2; t++) {
          const tree = new THREE.Group();
          const tTrunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.35, 0.5, 4.5, 8),
            trunkMat,
          );
          tTrunk.position.y = 2.25;
          tree.add(tTrunk);

          const canopyGeo1 = new THREE.SphereGeometry(3.6, 8, 6);
          canopyGeo1.scale(1.2, 0.6, 1.2);
          const c1 = new THREE.Mesh(canopyGeo1, foliageMat);
          c1.position.y = 5.2;
          tree.add(c1);

          const canopyGeo2 = new THREE.SphereGeometry(2.6, 8, 6);
          canopyGeo2.scale(1.1, 0.5, 1.1);
          const c2 = new THREE.Mesh(canopyGeo2, foliageMat);
          c2.position.y = 6.8;
          tree.add(c2);

          tree.position.set(t === 0 ? -4 : 4, 0, t === 0 ? 2 : -2);
          scGroup.add(tree);
        }
      } else {
        // 6. Highway Kilometer Post Marker & Speed Limit Sign ("60 KM/J")
        const kmPostGeo = new THREE.BoxGeometry(0.35, 0.85, 0.25);
        const kmPost = new THREE.Mesh(kmPostGeo, postMat);
        kmPost.position.set(0, 0.42, 0);
        scGroup.add(kmPost);

        const kmCap = new THREE.Mesh(
          new THREE.ConeGeometry(0.26, 0.2, 4),
          this._trackingMaterials.gantryGreen,
        );
        kmCap.position.set(0, 0.95, 0);
        kmCap.rotation.y = Math.PI / 4;
        scGroup.add(kmCap);

        const signPole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.04, 2.4, 8),
          gantrySteelMat,
        );
        signPole.position.set(1.5, 1.2, 0);
        scGroup.add(signPole);

        const signDisc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.45, 0.04, 24),
          this._trackingMaterials.speedLimit,
        );
        signDisc.rotation.x = Math.PI / 2;
        signDisc.position.set(1.5, 2.2, 0);
        scGroup.add(signDisc);

        for (let s = 0; s < 3; s++) {
          const shrub = new THREE.Mesh(
            new THREE.SphereGeometry(1.2 + s * 0.3, 6, 5),
            foliageMat,
          );
          shrub.scale.set(1.4, 0.6, 1.2);
          shrub.position.set(-3 + s * 3, 0.6, -1 + s * 1.5);
          scGroup.add(shrub);
        }
      }

      scGroup.visible = false;
      this._trackingRoadGroup.add(scGroup);
      this._trackingSceneryPool.push(scGroup);
    }
    // Dedicated truck mount group
    this._trackingTruckGroup = new THREE.Group();
    this._trackingTruckGroup.name = "tracking-truck-mount";
    scene.add(this._trackingTruckGroup);

    this._trackingCamera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 500);
    this._trackingScene = scene;
  }

  /**
   * Updates dynamically extruded 3D curved road ribbon along the active route corridor.
   * Leverages pre-allocated GPU buffer pools for zero per-frame rebuilding and zero GC pressure.
   */
  _updateCurvedRoadGeometry(THREE, samples, travelMeters, vr = null) {
    if (!this._trackingRoadGroup || !samples || samples.length < 2) return;
    const geos = this._trackingGeos;
    if (!geos) return;

    const numSamples = Math.min(samples.length, 128);

    // Helper: in-place ribbon update
    function updateRibbon(geo, lateralCenter, width, yOffset) {
      const posArr = geo.attributes.position.array;
      const uvArr = geo.attributes.uv.array;
      const halfW = width / 2;
      for (let i = 0; i < numSamples; i++) {
        const s = samples[i];
        const cx = s.x + s.nx * lateralCenter;
        const cz = s.z + s.nz * lateralCenter;

        // Left vertex
        posArr[i * 6 + 0] = cx - s.nx * halfW;
        posArr[i * 6 + 1] = yOffset;
        posArr[i * 6 + 2] = cz - s.nz * halfW;
        uvArr[i * 4 + 0] = 0;
        uvArr[i * 4 + 1] = s.dist / 8;

        // Right vertex
        posArr[i * 6 + 3] = cx + s.nx * halfW;
        posArr[i * 6 + 4] = yOffset;
        posArr[i * 6 + 5] = cz + s.nz * halfW;
        uvArr[i * 4 + 2] = 1;
        uvArr[i * 4 + 3] = s.dist / 8;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.uv.needsUpdate = true;
      geo.setDrawRange(0, (numSamples - 1) * 6);
    }

    // 1. Asphalt Road Surface (14m wide)
    updateRibbon(geos.road, 0, 14, 0);

    // 2. Center Dashed Line Markings
    const dashPosArr = geos.dash.attributes.position.array;
    let dashCount = 0;
    const maxDashes = 64;
    const yDash = 0.015;
    const halfDashW = 0.11;

    for (let i = 0; i < numSamples - 1 && dashCount < maxDashes; i++) {
      const s0 = samples[i];
      const s1 = samples[i + 1];
      if (s0.dist % 6.0 < 3.2) {
        const base = dashCount * 12;
        dashPosArr[base + 0] = s0.x - s0.nx * halfDashW;
        dashPosArr[base + 1] = yDash;
        dashPosArr[base + 2] = s0.z - s0.nz * halfDashW;

        dashPosArr[base + 3] = s0.x + s0.nx * halfDashW;
        dashPosArr[base + 4] = yDash;
        dashPosArr[base + 5] = s0.z + s0.nz * halfDashW;

        dashPosArr[base + 6] = s1.x - s1.nx * halfDashW;
        dashPosArr[base + 7] = yDash;
        dashPosArr[base + 8] = s1.z - s1.nz * halfDashW;

        dashPosArr[base + 9] = s1.x + s1.nx * halfDashW;
        dashPosArr[base + 10] = yDash;
        dashPosArr[base + 11] = s1.z + s1.nz * halfDashW;

        dashCount++;
      }
    }
    geos.dash.attributes.position.needsUpdate = true;
    geos.dash.setDrawRange(0, dashCount * 6);

    // 3. Fog Lines (outer edge lines at +/- 5.5m)
    updateRibbon(geos.leftFog, -5.5, 0.24, 0.012);
    updateRibbon(geos.rightFog, 5.5, 0.24, 0.012);

    // 4. Concrete Curbs (+/- 6.5m)
    updateRibbon(geos.leftCurb, -6.5, 1.4, 0.07);
    updateRibbon(geos.rightCurb, 6.5, 1.4, 0.07);

    // 5. Guardrail Beams (+/- 7.6m)
    updateRibbon(geos.leftGuardrail, -7.6, 0.12, 0.55);
    updateRibbon(geos.rightGuardrail, 7.6, 0.12, 0.55);

    // Concrete U-Ditch Drainage Channels (+/- 8.3m)
    if (geos.leftDrain) updateRibbon(geos.leftDrain, -8.3, 0.75, -0.04);
    if (geos.rightDrain) updateRibbon(geos.rightDrain, 8.3, 0.75, -0.04);

    // 6. Guardrail Posts from Pool
    let postIdx = 0;
    for (
      let i = (3 - (Math.round(samples[0].dist / 2.5) % 3)) % 3;
      i < numSamples;
      i += 3
    ) {
      const s = samples[i];
      for (const side of [-7.6, 7.6]) {
        this.posts.setMatrixAt(
          postIdx++,
          this.postTransform.makeTranslation(
            s.x + s.nx * side,
            0.4,
            s.z + s.nz * side,
          ),
        );
      }
    }
    this.posts.count = postIdx;
    this.posts.instanceMatrix.needsUpdate = true;

    // 7. Highway LED Lighting Poles from Pool
    let poleIdx = 0;
    for (
      let i = (11 - (Math.round(samples[0].dist / 2.5) % 11)) % 11;
      i < numSamples;
      i += 11
    ) {
      if (poleIdx < this._trackingPolePool.length) {
        const s = samples[i];
        const poleGroup = this._trackingPolePool[poleIdx++];
        poleGroup.position.set(s.x + s.nx * 9.0, 0, s.z + s.nz * 9.0);
        poleGroup.visible = true;
      }
    }
    for (let lp = poleIdx; lp < this._trackingPolePool.length; lp++) {
      this._trackingPolePool[lp].visible = false;
    }

    // 8. Roadside Highway Infrastructure & Natural Tropical Corridor
    for (const group of this._trackingSceneryPool) group.visible = false;
    for (
      let i = (5 - (Math.round(samples[0].dist / 2.5) % 5)) % 5;
      i < numSamples;
      i += 5
    ) {
      const s = samples[i];
      const scIdx =
        Math.abs(Math.round(s.dist / 12.5)) % this._trackingSceneryPool.length;
      const scGroup = this._trackingSceneryPool[scIdx];
      if (scGroup) {
        if (scGroup.userData.isGantry) {
          scGroup.position.set(s.x, 0, s.z);
          scGroup.rotation.y = Math.atan2(s.tx, s.tz);
        } else {
          const side = scIdx % 2 === 0 ? -22 : 22;
          scGroup.position.set(s.x + s.nx * side, 0, s.z + s.nz * side);
          scGroup.rotation.y = Math.atan2(s.tx, s.tz);
        }
        scGroup.visible = true;
      }
    }
  }
}
export function mount(host, read, fail) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { antialias: true });
  if (!context) throw Error("WebGL2");
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true });
  const road = new Road(),
    quality = createAdaptiveQualityController();
  road._initTrackingScene(T);
  const scene = road._trackingScene,
    camera = road._trackingCamera,
    group = road._trackingTruckGroup;
  const { v } = read(),
    model = createTruckMesh(T, VEHICLE_TYPES[v.i % 5], v.i);
  group.add(model);
  group.position.x = -2.1;
  road._trackingContactShadow.position.x = -2.1;
  const stacks = [];
  const box = new T.BoxGeometry(2.5, 2.6, 12);
  const materials = [0xb54b25, 0x365266, 0x397372, 0xdfbc88].map(
    (color) =>
      new T.MeshStandardMaterial({
        map: getContainerStackTexture(T, color, "ATLAS", "ATLU 614020 8"),
      }),
  );
  for (let i = 0; i < 18; i++) {
    const pile = new T.Group();
    for (let j = 0; j < 2 + (i % 3); j++) {
      const mesh = new T.Mesh(box, materials[(i + j) % 4]);
      mesh.position.y = 1.3 + j * 2.62;
      pile.add(mesh);
    }
    if (i % 3 === 0) {
      const steel = new T.MeshStandardMaterial({ color: 0xcd783a });
      for (const [x, y, z, w, h, d] of [
        [6, 11, 4, 1, 22, 1],
        [6, 11, -4, 1, 22, 1],
        [6, 22, 0, 2, 2, 39],
        [6, 27, 0, 0.8, 10, 0.8],
        [6, 24, 3, 4, 2, 5],
      ]) {
        const beam = new T.Mesh(new T.BoxGeometry(w, h, d), steel);
        beam.position.set(x, y, z);
        pile.add(beam);
      }
    }
    stacks.push(pile);
    scene.add(pile);
  }

  const trailer = model.getObjectByName("articulated");
  let disposed = false,
    dirty = true,
    frame = 0,
    last = 0,
    route = v.route,
    current = v.distance,
    origin = current,
    target = current,
    since = 0,
    angle = 0,
    pitch = 0.19,
    drag = null,
    previousMode = "",
    transition = 0;
  const cameraStart = new T.Vector3(),
    cameraEnd = new T.Vector3();
  const supportPosition = new T.Vector3();
  const obstacles = [...road._trackingPolePool, ...road._trackingSceneryPool];
  const glassWheels = [];
  if (v.i === 3)
    loadHeroGLBTruck(T)
      .then((mesh) => {
        if (disposed || !mesh) return;
        const size = new T.Box3().setFromObject(mesh).getSize(new T.Vector3());
        mesh.scale.multiplyScalar(2.5 / size.x);
        mesh.position.y -= new T.Box3().setFromObject(mesh).min.y;
        model.visible = false;
        group.add(mesh);
        mesh.traverse((obj) => {
          if (/wheel/i.test(obj.name) && !obj.isMesh) glassWheels.push(obj);
        });
        road._trackingContactShadow.scale.y = Math.min(
          1,
          ((size.z / size.x) * 2.5) / 15,
        );
        dirty = true;
        refresh();
      })
      .catch(() => {});
  const resize = () => {
    dirty = true;
    camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      Math.min(2, devicePixelRatio) *
        read().quality *
        quality.profile.pixelRatioScale,
    );
    renderer.setSize(host.clientWidth, host.clientHeight);
  };
  host.append(canvas);
  resize();
  const observer = new ResizeObserver(() => {
    resize();
    refresh();
  });
  observer.observe(host);
  canvas.style.touchAction = "none";
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY];
  };
  canvas.onpointermove = (e) => {
    if (drag) {
      angle += (e.clientX - drag[0]) * 0.01;
      pitch = Math.max(
        0.05,
        Math.min(1.5, pitch + (e.clientY - drag[1]) * 0.01),
      );
      drag = [e.clientX, e.clientY];
      dirty = true;
      refresh();
    }
  };
  canvas.onlostpointercapture = () => (drag = null);
  function draw(now) {
    frame = 0;
    if (disposed || document.hidden) return;
    const { v, mode, motion, buildings } = read();
    if (previousMode !== mode) {
      cameraStart.copy(camera.position);
      transition = previousMode && motion ? now : 0;
      previousMode = mode;
      angle = 0;
      pitch = 0.19;
      dirty = true;
    }
    if (route !== v.route) {
      // A connected leg starts at the shared hub. Never interpolate the old odometer on a new road.
      route = v.route;
      current = target = origin = v.distance;
      dirty = true;
    }
    if (target !== v.distance) {
      origin = current;
      target = v.distance;
      since = now;
      dirty = true;
    }
    if (dirty || current !== target || transition) {
      const level = quality.level;
      if (last && now - last < 250) quality.sample(now - last);
      if (level !== quality.level) resize();
      last = now;
      dirty = false;
      current = motion
        ? origin + (target - origin) * Math.min(1, (now - since) / 950)
        : target;
      const { samples, originSample } = getRouteWindow(
        ROUTES[v.route].waypoints,
        current,
        65,
        190,
        2.5,
        true,
      );
      // Extend the procedural apron under the chassis at the two terminal endpoints.
      const first = samples[0],
        end = samples.at(-1);
      if (first.sLocal > -12)
        samples.unshift({
          ...first,
          sLocal: -12,
          dist: first.dist - 12,
          x: first.x - 12 * first.tx,
          z: first.z - 12 * first.tz,
        });
      if (end.sLocal < 12)
        samples.push({
          ...end,
          sLocal: 12,
          dist: end.dist + 12,
          x: end.x + 12 * end.tx,
          z: end.z + 12 * end.tz,
        });
      road._updateCurvedRoadGeometry(T, samples, current);
      for (const [i, pile] of stacks.entries()) {
        const s = samples.find(
          (p) => Math.floor(p.dist / 15) % 18 === i && p.dist % 15 < 2.5,
        );
        pile.visible = !!s && buildings;
        if (pile.visible) {
          pile.position.set(s.x + s.nx * 32, 0, s.z + s.nz * 32);
          pile.rotation.y = Math.atan2(s.tx, s.tz);
        }
      }
      if (!buildings)
        road._trackingSceneryPool.forEach((m) => (m.visible = false));
      model.userData.setWheelRotation?.(current);
      for (const wheel of glassWheels) wheel.rotation.x = current / 0.5;
      if (trailer) trailer.rotation.y = trailerYaw(samples, trailer.position.z);
      // Hide objects that would intersect the line of sight in close road cameras.
      const theta =
        angle +
        ({
          Follow: -0.93,
          Chase: Math.PI,
          Side: 1.57,
          Front: 0,
          Operator: 1,
          Overview: 0.2,
        }[mode] ?? 0.7);
      const high = mode === "Overview" ? 1.48 : mode === "Chase" ? 0.22 : pitch;
      const radius =
        (mode === "Chase"
          ? 19
          : mode === "Overview"
            ? 54
            : mode === "Side"
              ? 20
              : 21) * Math.max(1, 1.28 / camera.aspect);
      cameraEnd.set(
        -2 + Math.sin(theta) * radius * Math.cos(high),
        1.6 + Math.sin(high) * radius,
        Math.cos(theta) * radius * Math.cos(high),
      );
      camera.position.copy(cameraEnd);
      if (transition) {
        const x = Math.min(1, (now - transition) / 520);
        const ease = x * x * (3 - 2 * x);
        camera.position.lerpVectors(cameraStart, cameraEnd, ease);
        camera.position.y += Math.sin(Math.PI * x) * 7;
        if (x >= 1) transition = 0;
      }
      camera.lookAt(-2, 1.7, mode === "Chase" ? 9 : 0);
      for (const obj of obstacles) {
        if (!obj.visible) continue;
        // A portal spans both carriageways. Its center is not the obstruction.
        if (obj.userData.supports) {
          for (const column of obj.userData.supports) {
            column.getWorldPosition(supportPosition);
            const u = (supportPosition.x + 2.1) / (camera.position.x + 2.1);
            if (
              u > 0 &&
              u < 1 &&
              Math.abs(supportPosition.z - u * camera.position.z) <
                (1 - u) * 8.5 + 1
            ) {
              obj.visible = false;
              break;
            }
          }
          if (Math.abs(obj.position.z) < 10 && camera.position.y > 7)
            obj.visible = false;
          continue;
        }
        const fraction = (obj.position.x + 2) / (camera.position.x + 2);
        if (
          fraction > 0 &&
          fraction < 1 &&
          Math.abs(obj.position.z - camera.position.z * fraction) <
            4 + (1 - fraction) * 5
        )
          obj.visible = false;
      }
      renderer.render(scene, camera);
      canvas.dataset.stats = JSON.stringify({
        ...renderer.info.render,
        meters: originSample.distanceMeters,
        level,
      });
    }
    if (current !== target || transition) refresh();
  }
  function refresh() {
    if (!disposed && !frame && !document.hidden)
      frame = requestAnimationFrame(draw);
  }
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const visibility = () => {
    stop();
    refresh();
  };
  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    observer.disconnect();
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("pagehide", stop);
    window.removeEventListener("pageshow", refresh);
    scene.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      o.geometry?.dispose();
      for (const m of [].concat(o.material || [])) {
        m.map?.dispose();
        m.dispose();
      }
    });
    _engineTextureCache.clear();
    renderer.dispose();
    canvas.remove();
    renderer.forceContextLoss();
  }
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    if (!disposed) {
      dispose();
      fail();
    }
  });
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("pagehide", stop);
  window.addEventListener("pageshow", refresh);
  draw(performance.now());
  return Object.assign(dispose, { refresh });
}
