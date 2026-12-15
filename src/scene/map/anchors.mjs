import { cities, lanes } from '../../game/map/board.mjs'

export const mapUrl = '/models/maps/world.glb'
export const anchorNames = cities.map(id => 'CITY_' + id)
export const exits = ['EXIT_west', 'EXIT_east']

export function validateNames(names) {
  const errors = []
  const expected = new Set([...anchorNames, ...exits])
  const seen = new Set()
  for (const name of names) {
    if (!/^(CITY_|EXIT_)/i.test(name)) continue
    if (!expected.has(name)) errors.push('Unknown marker ' + name)
    if (seen.has(name)) errors.push('Duplicate marker ' + name)
    seen.add(name)
  }
  for (const name of anchorNames) if (!seen.has(name)) errors.push('Missing ' + name)
  if (seen.has(exits[0]) !== seen.has(exits[1])) errors.push('Provide both EXIT markers')
  if (errors.length) throw new Error(errors.join('\n'))
}

// Coordinates in the map's local frame. Mount overlays under the same root.
export function bindMap(markers) {
  validateNames(markers.map(m => m.name))
  const points = new Map(markers.map(m => [m.name, m.position]))
  const positions = Object.fromEntries(cities.map(id => [id, points.get('CITY_' + id)]))
  const used = new Map()
  for (const [name, point] of points) {
    if (![...anchorNames, ...exits].includes(name)) continue
    if (point?.length !== 3 || !point.every(Number.isFinite)) throw Error('Invalid point ' + name)
    const key = point.join(',')
    if (used.has(key)) throw Error(name + ' overlaps ' + used.get(key))
    used.set(key, name)
  }
  const xs = Object.values(positions).map(p => p[0])
  const margin = (Math.max(...xs) - Math.min(...xs)) * 0.08
  const routes = lanes.map(({id, from, to}) => {
    const a = positions[from], b = positions[to]
    if (id !== 'mexico--canton') return {id, segments: [[a,b]]}
    const west = points.get('EXIT_west') ?? [Math.min(...xs)-margin,a[1],a[2]]
    const east = points.get('EXIT_east') ?? [Math.max(...xs)+margin,b[1],b[2]]
    return {id, segments: [[a,west],[east,b]]}
  })
  return {positions, routes}
}
