import { Matrix4, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { bindMap, mapUrl } from './anchors.mjs'

export function readScene({scene, parser}) {
  // GLTFLoader may sanitize or deduplicate names. Check the originals too.
  const markers = []
  scene.updateWorldMatrix(true, true)
  const inverse = new Matrix4().copy(scene.matrixWorld).invert()
  scene.traverse(object => {
    const index = parser.associations.get(object)?.nodes
    if (index == null) return
    const name = parser.json.nodes[index].name ?? ''
    if (!/^(CITY_|EXIT_)/i.test(name)) return
    const point = new Vector3().setFromMatrixPosition(object.matrixWorld).applyMatrix4(inverse)
    markers.push({name, position: point.toArray()})
  })
  return {root: scene, ...bindMap(markers)}
}

export async function loadWorld(url = mapUrl) {
  const gltf = await new GLTFLoader().loadAsync(url)
  return readScene(gltf)
}

// Run the same transform path in Node without browser image decoding.
export async function checkGLB(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const uint = offset => view.getUint32(offset, true)
  if (bytes.length < 20 || uint(0) !== 0x46546c67 || uint(4) !== 2 ||
      uint(8) !== bytes.length || uint(16) !== 0x4e4f534a || uint(12) > bytes.length-20)
    throw Error('Expected a complete glTF 2.0 binary (.glb)')
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20+uint(12))))
  const nodes = json.nodes.map(({name, translation, rotation, scale, matrix, children}) =>
    ({name, translation, rotation, scale, matrix, children}))
  const {asset, scene, scenes} = json
  const graph = await new GLTFLoader().parseAsync({asset, scene, scenes, nodes}, '')
  const result = readScene(graph)
  return {...result, meshCount: json.meshes?.length ?? 0}
}
