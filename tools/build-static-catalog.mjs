import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = path.join(root, 'bank', 'manifest.json');
const outputPath = path.join(root, 'asset-catalog.json');

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const convert = (category, id, spec) => {
  const geo = spec?.geo;
  if (!geo?.file || typeof geo.file !== 'string' || geo.file.includes('..') || geo.file.startsWith('/')) return null;
  return {
    category,
    id: String(id),
    name: String(spec.characterName || spec.bindings?.[0]?.name || spec.name || spec.sourceName || id),
    variant: String(spec.name || spec.sourceName || ''),
    sourceName: String(spec.sourceName || ''),
    brawlerId: Number.isFinite(Number(spec.brawlerId)) ? Number(spec.brawlerId) : null,
    kind: String(spec.kind || spec.characterTypeSource || ''),
    file: geo.file,
    source: String(geo.source || ''),
    bytes: Number(geo.storedBytes) || 0,
    nodes: Number(geo.nodes) || 0,
    meshes: Number(geo.meshes) || 0,
    animationRoles: Object.keys(spec.clips || {}).filter(role => spec.clips[role]?.file),
  };
};
const list = (category, source) => Object.entries(source || {}).map(([id, spec]) => convert(category, id, spec)).filter(Boolean);
const catalog = {
  format: 'bsinfo-asset-catalog',
  assetVersion: manifest.assetVersion || null,
  characters: list('character', manifest.models),
  npcs: list('npc', manifest.npcModels),
  objects: list('object', manifest.objects),
};
fs.writeFileSync(outputPath, `${JSON.stringify(catalog)}\n`);
console.log(`Wrote ${path.relative(root, outputPath)}: ${catalog.characters.length} characters, ${catalog.npcs.length} NPCs, ${catalog.objects.length} objects.`);
