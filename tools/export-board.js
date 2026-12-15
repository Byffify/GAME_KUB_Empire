import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
export async function exportBoard(scene) {
  const copy = scene.clone();
  copy.traverse((obj) => {
    if (obj.isLight || obj.material?.isShadowMaterial) obj.visible = false;
  });
  const binary = await new GLTFExporter().parseAsync(copy, {
    binary: true,
    onlyVisible: true,
  });
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(new Blob([binary]));
  });
}
