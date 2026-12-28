// Writes a tiny untextured GLB so the drop-in model path can be tested without a Meshy account.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { writeFileSync } from 'node:fs';

if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => { this.result = buf; this.onloadend && this.onloadend(); });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = 'data:application/octet-stream;base64,' + Buffer.from(buf).toString('base64');
        this.onloadend && this.onloadend();
      });
    }
  };
}

const scene = new THREE.Scene();
const mesh = new THREE.Mesh(
  new THREE.ConeGeometry(0.5, 1.6, 6),
  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
);
mesh.position.y = 0.8;
mesh.name = 'test-warden';
scene.add(mesh);
const exporter = new GLTFExporter();
const glb = await exporter.parseAsync(scene, { binary: true });
writeFileSync(process.argv[2] || '/tmp/player.glb', Buffer.from(glb));
console.log('wrote', process.argv[2] || '/tmp/player.glb', glb.byteLength);
