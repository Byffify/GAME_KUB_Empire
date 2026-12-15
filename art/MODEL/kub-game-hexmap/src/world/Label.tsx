import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { FACTION_COLORS, FACTION_TAG } from '../game/constants';
import type { MapNode, ResourceType } from '../game/gameTypes';

const RESOURCE_ICON: Record<ResourceType, string> = {
  Gold: '🪙',
  Silver: '⚪',
  Spice: '🌶️',
  Sugar: '🌿',
  Timber: '🪵',
};

const GOLD = '#d9a93f';
const S = 2; // canvas supersampling

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Pill tag like the reference: [dice] [icon] NAME [ES]. Drawn to a canvas, no DOM. */
export function Label({ node, position }: { node: MapNode; position: [number, number, number] }) {
  const { texture, aspect } = useMemo(() => {
    const H = 44 * S;
    const pad = 12 * S;
    const font = `700 ${18 * S}px "Segoe UI", system-ui, sans-serif`;
    const tagFont = `800 ${12 * S}px "Segoe UI", system-ui, sans-serif`;
    const icon = node.building === 'home' ? '👑' : node.resource ? RESOURCE_ICON[node.resource] : '🧭';
    const name = node.name + (node.isDiscovery ? ' ★' : '');
    const tag = node.owner ? FACTION_TAG[node.owner] : null;
    const border = node.owner ? FACTION_COLORS[node.owner] : GOLD;

    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = font;
    const nameW = ctx.measureText(name).width;
    ctx.font = tagFont;
    const tagW = tag ? ctx.measureText(tag).width + 12 * S : 0;
    const diceW = node.diceNumber !== null ? 30 * S : 0;
    const iconW = 26 * S;
    const W = Math.ceil(pad + diceW + iconW + nameW + (tag ? 8 * S + tagW : 0) + pad);
    ctx.canvas.width = W;
    ctx.canvas.height = H;

    roundRect(ctx, 2 * S, 2 * S, W - 4 * S, H - 4 * S, 9 * S);
    ctx.fillStyle = 'rgba(24,19,14,0.92)';
    ctx.fill();
    ctx.lineWidth = 2.5 * S;
    ctx.strokeStyle = border;
    ctx.stroke();

    let x = pad;
    ctx.textBaseline = 'middle';
    if (node.diceNumber !== null) {
      ctx.beginPath();
      ctx.arc(x + 12 * S, H / 2, 12 * S, 0, Math.PI * 2);
      ctx.fillStyle = '#b8322c';
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `800 ${14 * S}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(node.diceNumber), x + 12 * S, H / 2 + S);
      x += diceW;
    }
    ctx.textAlign = 'left';
    ctx.font = `${16 * S}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
    ctx.fillText(icon, x, H / 2 + S);
    x += iconW;
    ctx.font = font;
    ctx.fillStyle = '#f6ecd6';
    ctx.fillText(name, x, H / 2 + S);
    x += nameW + 8 * S;
    if (tag && node.owner) {
      roundRect(ctx, x, H / 2 - 10 * S, tagW, 20 * S, 4 * S);
      ctx.fillStyle = FACTION_COLORS[node.owner];
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = tagFont;
      ctx.fillText(tag, x + 6 * S, H / 2 + S);
    }

    const tex = new CanvasTexture(ctx.canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    return { texture: tex, aspect: W / H };
  }, [node.name, node.diceNumber, node.resource, node.owner, node.building, node.isDiscovery]);

  useEffect(() => () => texture.dispose(), [texture]);

  const height = 0.36;
  return (
    <group position={position}>
      {/* stem from the pin to the tag */}
      <mesh position={[0, -0.2, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.012, 0.012, 0.4, 4]} />
        <meshBasicMaterial color={node.owner ? FACTION_COLORS[node.owner] : GOLD} />
      </mesh>
      <sprite raycast={() => null} position={[0, height / 2, 0]} scale={[height * aspect, height, 1]} renderOrder={10}>
        <spriteMaterial map={texture} transparent depthWrite={false} depthTest={false} />
      </sprite>
    </group>
  );
}
