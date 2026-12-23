// Skupno za eleventy.config.js in src/oznanila/oznanila.11tydata.js

export function toDate(v) {
  if (v instanceof Date) return v;
  const [y, m, d] = String(v).slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

// Številka tedna po ISO (ponedeljek–nedelja). Ujema se s številko »Veselega oznanila« (št. 48 = 29. 11. 2026).
export function teden(v) {
  const d = toDate(v);
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
}

export const naslov = (data) => data.naslov || `Veselo oznanilo št. ${teden(data.datum)}`;
