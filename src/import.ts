import Papa from "papaparse";
import {
  ROUTES,
  shipment,
  validate,
  requireThat,
  type Store,
  type Shipment,
} from "./domain.ts";
export function format(a: Shipment) {
  const r = ROUTES[a.route];
  return {
    id: a.id,
    origin: r.from,
    destination: r.to,
    weightKg: a.weight,
    client: a.client,
    cargo: a.cargo,
    note: a.note,
    from: a.from,
    until: a.until,
    status: a.status,
  };
}
export function preview(s: Store, text: string) {
  const result = Papa.parse<Record<string, string>>(
    text.replace(/^\ufeff/, ""),
    {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (x) => x.trim().toLowerCase(),
    },
  );
  requireThat(
    text.length <= 262144 &&
      result.data.length &&
      result.data.length <= 1000 &&
      ["id", "origin", "destination", "weightkg"].every((k) =>
        result.meta.fields?.includes(k),
      ) &&
      !result.meta.renamedHeaders,
    "CSV",
  );
  const seen = new Set(s.shipments.map((a) => a.id));
  return result.data.map((r, i) => {
    const id = r.id?.trim() || "",
      route = ROUTES.findIndex(
        (x) => x.from === r.origin && x.to === r.destination,
      );
    const a = {
      ...shipment(s.now, route, id),
      weight: Number(r.weightkg),
      client: r.client || "Demo A",
      cargo: r.cargo || "General",
      note: r.note || "",
      from: Number(r.from || s.now),
      until: Number(r.until || s.now + 7200000),
    };
    let reason = "";
    try {
      requireThat(
        !result.errors.some((e) => e.row === undefined || e.row === i),
        "CSV",
      );
      requireThat(
        /^[\p{L}\d_][\p{L}\d_.-]{0,60}$/u.test(id) && !seen.has(id),
        "ID",
      );
      requireThat(route >= 0, "Corridor");
      requireThat(
        /^\d+(\.\d+)?$/.test(r.weightkg) && a.weight > 0 && a.weight <= 24000,
        "Weight",
      );
      requireThat(["Cold", "General", "Liquid"].includes(a.cargo), "Cargo");
      requireThat(!r.status || r.status === "DRAFT", "Status");
      validate(s, a);
      seen.add(id);
    } catch (e) {
      reason = (e as Error).message;
    }
    return { line: i + 2, a, reason };
  });
}
