// Which board to draw. true: the hex-tile board (HexWorld.tsx). false: the original
// coastline map. A visit can override it with ?map=hex or ?map=classic.
const mapParam = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('map');
export const HEX_BOARD = mapParam ? mapParam === 'hex' : true;

// Feature switches for the 3D world. The map-polish pass turns everything but the map off;
// flip these back to true to bring each layer back. Nothing behind them is deleted.
export const SHOW = {
  ships: true,
  flags: true,
  labels: true,
  nodes: true,
  buildings: false, // castles/docks/houses at cities: off so the country reads
  goods: false, // signature goods, crates and barrels beside each city
  lanes: true,
  territory: true, // owner-tinted land with inked borders and fences
  nature: true, // instanced trees and rocks on the map
  roomDecor: false, // captains, chairs, table props
} as const;
