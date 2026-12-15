// The server owns topology. Only the rendering IDs retain the legacy underscores.
import { NODE_DEFS, LANE_DEFS } from "../backend.generated.mjs";
const aliases = new Map([
  ["goldcoast", "gold_coast"],
  ["spiceislands", "spice_islands"],
]);
export const cityId = (id) => aliases.get(id) ?? id;
export const nodeId = (id) => id.replaceAll("_", "");
// Blender's marker template uses this stable order, independent of faction order.
const markerOrder =
  "london lisbon amsterdam seville virginia newfoundland caribbean mexico peru potosi brazil gold_coast cape malabar ceylon java spice_islands canton".split(
    " ",
  );
export const cities = NODE_DEFS.map((n) => cityId(n.id)).sort(
  (a, b) => markerOrder.indexOf(a) - markerOrder.indexOf(b),
);
import spread from "../../../art/World/frontier.json" with { type: "json" };
const convert = (l) => {
  const from = cityId(l.from),
    to = cityId(l.to);
  return { from, to, id: from + "--" + to, backendId: l.id };
};
export const lanes = LANE_DEFS.map(convert);
const frontier = spread.lanes.map(convert);
export const lanesFor = (s) => (s?.spread ? frontier : lanes);
export { spread };
