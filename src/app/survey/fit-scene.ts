import * as THREE from 'three';
import { bandLanes, frontDepth, mirroredControls, type TemplateMesh } from './fit-geometry';
import type { FitPoint, MeshFitPreference } from './fit-preference';

export function createFitScene(canvas: HTMLCanvasElement, mesh: TemplateMesh) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-100, 100, 100, -100, .1, 2000);
  camera.position.z = 400;
  camera.updateMatrixWorld();

  scene.add(new THREE.HemisphereLight('#e5efff', '#26334e', 2));
  for (const [x, y, z, intensity] of [[100, 170, 240, 3], [-170, 20, 100, 1.3]]) {
    const light = new THREE.DirectionalLight('#e2edff', intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }

  const face = new THREE.BufferGeometry();
  face.setAttribute('position', new THREE.Float32BufferAttribute(mesh.positions, 3));
  face.setIndex(mesh.indices);
  face.computeVertexNormals();
  scene.add(new THREE.Mesh(face, new THREE.MeshStandardMaterial({ color: '#7895ae', roughness: .8, side: THREE.DoubleSide })));

  const depth = frontDepth(mesh);
  const band = new THREE.BufferGeometry();
  const rows = 12 * 24;
  const positions = new THREE.BufferAttribute(new Float32Array(rows * 5 * 3), 3);
  band.setAttribute('position', positions);
  const triangles: number[] = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < 4; j++) {
      const a = i * 5 + j;
      const b = ((i + 1) % rows) * 5 + j;
      triangles.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  band.setIndex(triangles);
  const cushion = new THREE.Mesh(band, new THREE.MeshBasicMaterial({
    color: '#b99adb', side: THREE.DoubleSide, transparent: true, opacity: .78, depthTest: false, depthWrite: false
  }));
  cushion.renderOrder = 2;
  cushion.frustumCulled = false;
  scene.add(cushion);

  const sphere = new THREE.SphereGeometry(1.6, 12, 8);
  const points = Array.from({ length: 12 }, () => {
    const dot = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color: '#f9d17c', transparent: true, depthTest: false, depthWrite: false }));
    dot.renderOrder = 4;
    scene.add(dot);
    return dot;
  });
  const render = () => renderer.render(scene, camera);
  const resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (!width || !height) return;
    const aspect = width / height;
    const halfHeight = Math.max(90, 75 / aspect);
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight + 7;
    camera.bottom = -halfHeight + 7;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    render();
  });
  resize.observe(canvas);

  return {
    draw(fit: MeshFitPreference, selected: number): boolean {
      const samples = bandLanes(fit).flat();
      const heights = samples.map(({ x, y }) => depth(x, y));
      const centerDepth = depth(fit.center.x, fit.center.y);
      if (centerDepth === undefined || heights.some(z => z === undefined)) return false;

      samples.forEach(({ x, y }, i) => positions.setXYZ(i, x, y, heights[i]!));
      positions.needsUpdate = true;
      mirroredControls(fit).forEach(({ x, y }, i) => {
        const dot = points[i];
        const active = i === selected || i === points.length - selected;
        dot.position.set(x, y, depth(x, y) ?? 0);
        dot.material.color.set(active ? '#fff2a1' : '#f9d17c');
        dot.scale.setScalar(active ? 1.25 : 1);
      });
      render();
      return true;
    },
    hit(event: PointerEvent): FitPoint {
      const rect = canvas.getBoundingClientRect();
      return {
        x: camera.left + (event.clientX - rect.left) / rect.width * (camera.right - camera.left),
        y: camera.top - (event.clientY - rect.top) / rect.height * (camera.top - camera.bottom)
      };
    },
    canPlace: ({ x, y }: FitPoint) => depth(x, y) !== undefined,
    handleRadius: (index: number) => sphere.parameters.radius * points[index].scale.x,
    destroy(): void {
      resize.disconnect();
      scene.traverse(object => {
        if ('geometry' in object && object.geometry instanceof THREE.BufferGeometry) object.geometry.dispose();
        if ('material' in object && object.material instanceof THREE.Material) object.material.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
