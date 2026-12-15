import { cityId } from "./map/board.mjs";

export const nationsById = Object.freeze([
  "spain",
  "england",
  "portugal",
  "netherlands",
]);
export const chainSeatByGameSeat = Object.freeze([2, 1, 0, 3]);
export const cityIds = Object.freeze({
  london: 0,
  amsterdam: 1,
  lisbon: 2,
  seville: 3,
  caribbean: 4,
  mexico: 5,
  peru: 6,
  potosi: 7,
  brazil: 8,
  virginia: 9,
  newfoundland: 10,
  gold_coast: 11,
  cape: 12,
  malabar: 13,
  spice_islands: 14,
  ceylon: 15,
  java: 16,
  canton: 17,
});
export const uniqueGoods = Object.freeze({
  Doubloon: { id: 0, nation: 0, recipe: [0, 1, 0, 0, 2], art: "star" },
  "Navy Rum": { id: 1, nation: 1, recipe: [1, 0, 2, 0, 0], art: "solo" },
  "Pastel de Nata": { id: 2, nation: 2, recipe: [0, 0, 2, 1, 0], art: "guide" },
  "VOC Chest": { id: 3, nation: 3, recipe: [1, 0, 0, 2, 0], art: "chest" },
});
const styles = ["Harbor Brass", "Ocean Blue", "Admiral Crimson"];
const sails = ["Harbor Sails", "Ocean Sails", "Crimson Sails"];
// Character skins use nation*10 + style (1-33). Ship skins use 100 + the same number (101-133).
export const skins = Object.freeze(
  nationsById.flatMap((nation, nationId) =>
    styles.map((name, i) => ({
      id: nationId * 10 + i + 1,
      nation,
      name,
      kind: "character",
    })),
  ),
);
export const shipSkins = Object.freeze(
  nationsById.flatMap((nation, nationId) =>
    sails.map((name, i) => ({
      id: 100 + nationId * 10 + i + 1,
      nation,
      name,
      kind: "ship",
    })),
  ),
);
export const allSkins = Object.freeze([...skins, ...shipSkins]);
export const skinInfo = (id) => allSkins.find((x) => x.id === id) ?? null;
export function inChainOrder(values) {
  return chainSeatByGameSeat.map((gameSeat) => values[gameSeat]);
}
const eventSinks = new WeakMap();
/** The server registers a sink per match. Online play forwards each event to the chain queue; client-side bots never register one. */
export const setEventSink = (state, fn) => eventSinks.set(state, fn);
export function matchEvent(state, kind, gameSeat, a, b) {
  const event = {
    kind,
    player: chainSeatByGameSeat[gameSeat],
    a,
    round: state.round,
  };
  if (b !== undefined) event.b = b;
  (state.matchEvents ??= []).push(event);
  eventSinks.get(state)?.(event);
}
export const chainCity = (key) => {
  const id = cityIds[cityId(key)];
  if (id === undefined) throw Error("Unregistered city");
  return id;
};
