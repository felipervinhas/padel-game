// Prepara o Node para usar os leitores do three.js, que esperam um navegador.
import fs from 'fs';
globalThis.window = globalThis; globalThis.self = globalThis;
const el = () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, set src(v) {}, getContext: () => null });
globalThis.document = { createElement: el, createElementNS: el };
export const THREE = await import('three');
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
export const load = f => { const b = fs.readFileSync(f); const l = new FBXLoader(); return l.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''); };
