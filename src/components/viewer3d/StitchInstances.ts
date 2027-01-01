import * as THREE from 'three';
import type { SolvedMesh, StitchGraph } from '../../engine';

export type ViewerDisplayMode = 'yarn' | 'both' | 'graph';

export interface StitchInstanceBundle {
  group: THREE.Group;
  update(
    graph: StitchGraph,
    solved: SolvedMesh,
    yarnPalette: Record<string, string>,
    defaultColor: string,
    errorLines: Set<number>,
    darkMode: boolean
  ): void;
  setDisplayMode(mode: ViewerDisplayMode): void;
  dispose(): void;
}

function resolveHexColor(
  colorKey: string,
  yarnPalette: Record<string, string>,
  defaultColor: string
): string {
  if (colorKey.startsWith('#')) return colorKey;
  return yarnPalette[colorKey] ?? defaultColor;
}

export function createStitchInstances(): StitchInstanceBundle {
  const group = new THREE.Group();

  // Slightly flattened torus reads like a cozy interlocked crochet loop
  const stitchGeometry = new THREE.TorusGeometry(0.46, 0.22, 8, 14);
  stitchGeometry.scale(1.0, 0.92, 0.72);

  // Do NOT set vertexColors: true — Three.js handles instanceColor automatically
  const stitchMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.82,
    metalness: 0.04,
  });

  const lineMaterial = new THREE.LineBasicMaterial({
    color: 0x3b352f,
    transparent: true,
    opacity: 0.45,
  });

  let instancedMesh: THREE.InstancedMesh | null = null;
  let allocatedCount = 0;
  let lineSegments: THREE.LineSegments | null = null;
  let displayMode: ViewerDisplayMode = 'yarn';

  const basisMatrix = new THREE.Matrix4();
  const instanceMatrix = new THREE.Matrix4();
  const scaleVec = new THREE.Vector3();
  const xAxis = new THREE.Vector3();
  const yAxis = new THREE.Vector3();
  const zAxis = new THREE.Vector3();
  const posVec = new THREE.Vector3();
  const color = new THREE.Color();
  const errorTint = new THREE.Color('#D32F2F');

  const applyVisibility = () => {
    if (instancedMesh) {
      instancedMesh.visible = displayMode === 'yarn' || displayMode === 'both';
    }
    if (lineSegments) {
      lineSegments.visible = displayMode === 'both' || displayMode === 'graph';
    }
  };

  return {
    group,

    update(graph, solved, yarnPalette, defaultColor, errorLines, darkMode) {
      const count = graph.nodes.length;

      lineMaterial.color.set(darkMode ? '#D8CFC4' : '#3E3630');
      lineMaterial.opacity = displayMode === 'graph' ? 0.82 : 0.42;

      if (count === 0) {
        if (instancedMesh) {
          instancedMesh.count = 0;
          instancedMesh.visible = false;
        }
        if (lineSegments) {
          lineSegments.visible = false;
        }
        return;
      }

      // Reallocate InstancedMesh only when capacity needs to grow
      if (!instancedMesh || count > allocatedCount) {
        if (instancedMesh) {
          group.remove(instancedMesh);
          instancedMesh.dispose();
        }
        allocatedCount = Math.max(count, Math.ceil(count * 1.25));
        instancedMesh = new THREE.InstancedMesh(
          stitchGeometry,
          stitchMaterial,
          allocatedCount
        );
        instancedMesh.frustumCulled = false;
        group.add(instancedMesh);
      }

      instancedMesh.count = count;

      const { positions, tangents, ups } = solved;

      for (let i = 0; i < count; i += 1) {
        const node = graph.nodes[i];
        const i3 = i * 3;

        posVec.set(positions[i3], positions[i3 + 1], positions[i3 + 2]);
        xAxis.set(tangents[i3], tangents[i3 + 1], tangents[i3 + 2]).normalize();
        yAxis.set(ups[i3], ups[i3 + 1], ups[i3 + 2]).normalize();
        zAxis.crossVectors(xAxis, yAxis).normalize();
        // Re-orthogonalize yAxis for strict right-handed frame
        yAxis.crossVectors(zAxis, xAxis).normalize();

        basisMatrix.makeBasis(xAxis, yAxis, zAxis);

        const heightScale = 0.72 + 0.34 * node.height;
        const widthScale = node.stitch === 'sl_st' ? 0.78 : node.stitch === 'ch' ? 0.84 : 1.0;
        scaleVec.set(widthScale, heightScale, 0.92);

        instanceMatrix.copy(basisMatrix).scale(scaleVec);
        instanceMatrix.setPosition(posVec);
        instancedMesh.setMatrixAt(i, instanceMatrix);

        color.set(resolveHexColor(node.colorKey, yarnPalette, defaultColor));
        if (errorLines.has(node.sourceLine)) {
          color.lerp(errorTint, 0.45);
        }
        instancedMesh.setColorAt(i, color);
      }

      instancedMesh.instanceMatrix.needsUpdate = true;
      if (instancedMesh.instanceColor) {
        instancedMesh.instanceColor.needsUpdate = true;
      }

      // Build lightweight line segments for horizontal + vertical structural edges
      const structuralEdges = graph.edges.filter((e) => e.kind !== 'bend');
      const linePositions = new Float32Array(structuralEdges.length * 6);
      for (let e = 0; e < structuralEdges.length; e += 1) {
        const edge = structuralEdges[e];
        const a3 = edge.a * 3;
        const b3 = edge.b * 3;
        const out = e * 6;
        linePositions[out] = positions[a3];
        linePositions[out + 1] = positions[a3 + 1];
        linePositions[out + 2] = positions[a3 + 2];
        linePositions[out + 3] = positions[b3];
        linePositions[out + 4] = positions[b3 + 1];
        linePositions[out + 5] = positions[b3 + 2];
      }

      if (lineSegments) {
        lineSegments.geometry.dispose();
        lineSegments.geometry = new THREE.BufferGeometry();
        lineSegments.geometry.setAttribute(
          'position',
          new THREE.BufferAttribute(linePositions, 3)
        );
      } else {
        const lineGeo = new THREE.BufferGeometry();
        lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
        lineSegments = new THREE.LineSegments(lineGeo, lineMaterial);
        lineSegments.frustumCulled = false;
        group.add(lineSegments);
      }

      applyVisibility();
    },

    setDisplayMode(mode) {
      displayMode = mode;
      lineMaterial.opacity = mode === 'graph' ? 0.82 : 0.42;
      applyVisibility();
    },

    dispose() {
      if (instancedMesh) {
        group.remove(instancedMesh);
        instancedMesh.dispose();
        instancedMesh = null;
      }
      if (lineSegments) {
        group.remove(lineSegments);
        lineSegments.geometry.dispose();
        lineSegments = null;
      }
      stitchGeometry.dispose();
      stitchMaterial.dispose();
      lineMaterial.dispose();
    },
  };
}
