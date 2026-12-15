import { readFile } from 'node:fs/promises'
import { checkGLB } from '../src/scene/map/loadWorld.mjs'
import { mapUrl } from '../src/scene/map/anchors.mjs'

const file = process.argv[2] ?? 'public' + mapUrl
try {
  const {positions, routes, meshCount} = await checkGLB(await readFile(file))
  console.log(file, Object.keys(positions).length, 'cities,', routes.length, 'lanes,', meshCount, 'meshes')
  if (!meshCount) console.warn('Markers only. No terrain mesh.')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
