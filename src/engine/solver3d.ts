import type { SolvedMesh, StitchGraph, StitchNode } from './types';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

export function solveStitchGraph(
  graph: StitchGraph,
  options?: { iterations?: number }
): SolvedMesh {
  const startMs = nowMs();
  const count = graph.nodes.length;

  const positions = new Float32Array(count * 3);
  const tangents = new Float32Array(count * 3);
  const ups = new Float32Array(count * 3);

  if (count === 0) {
    return {
      positions,
      tangents,
      ups,
      bounds: {
        min: [0, 0, 0],
        max: [0, 0, 0],
        radius: 1,
      },
      iterations: 0,
      solveTimeMs: nowMs() - startMs,
    };
  }

  // Group node IDs by rowIndex
  const rows: StitchNode[][] = Array.from({ length: graph.rowCount }, () => []);
  for (const node of graph.nodes) {
    if (rows[node.rowIndex]) {
      rows[node.rowIndex].push(node);
    }
  }

  // Step A: Kinematic initial 3D layout
  if (graph.isInTheRound) {
    for (let r = 0; r < rows.length; r += 1) {
      const rowNodes = rows[r];
      const n = rowNodes.length;
      if (n === 0) continue;

      if (r === 0) {
        const radius = Math.max(0.45, (n / (2 * Math.PI)) * 0.72);
        for (let k = 0; k < n; k += 1) {
          const node = rowNodes[k];
          const theta = (k / n) * Math.PI * 2;
          const idx = node.id * 3;
          positions[idx] = radius * Math.cos(theta);
          positions[idx + 1] = 0;
          positions[idx + 2] = radius * Math.sin(theta);
        }
        continue;
      }

      // Count children per parent node for sibling angular spread & local push
      const childCountByParent = new Map<number, number>();
      for (let k = 0; k < n; k += 1) {
        for (const pid of rowNodes[k].parentIds) {
          childCountByParent.set(pid, (childCountByParent.get(pid) ?? 0) + 1);
        }
      }

      const rawPush = new Float32Array(n);
      const isAnchored = new Uint8Array(n);
      const parentR = new Float32Array(n);
      const parentY = new Float32Array(n);
      const targetAngle = new Float32Array(n);
      const siblingSeenByParent = new Map<number, number>();

      for (let k = 0; k < n; k += 1) {
        const node = rowNodes[k];
        if (node.parentIds.length === 0) continue;

        isAnchored[k] = 1;
        let apx = 0;
        let apy = 0;
        let apz = 0;
        let maxParentChildren = 1;

        for (const pid of node.parentIds) {
          const p3 = pid * 3;
          apx += positions[p3];
          apy += positions[p3 + 1];
          apz += positions[p3 + 2];
          const cc = childCountByParent.get(pid) ?? 1;
          if (cc > maxParentChildren) maxParentChildren = cc;
        }

        const pCount = node.parentIds.length;
        apx /= pCount;
        apy /= pCount;
        apz /= pCount;

        const rParent = Math.max(0.42, Math.hypot(apx, apz));
        let angle = Math.atan2(apz, apx);

        // Spread multiple children sharing one parent slightly along the arc
        if (pCount === 1 && maxParentChildren > 1) {
          const pid = node.parentIds[0];
          const sibIdx = siblingSeenByParent.get(pid) ?? 0;
          siblingSeenByParent.set(pid, sibIdx + 1);
          angle += ((sibIdx - (maxParentChildren - 1) / 2) * 0.75) / rParent;
        }

        parentR[k] = rParent;
        parentY[k] = apy;
        targetAngle[k] = angle;

        if (node.stitch === 'inc' || maxParentChildren === 2) {
          rawPush[k] = 0.62;
        } else if (node.stitch === 'inc3' || maxParentChildren >= 3) {
          rawPush[k] = 1.05;
        } else if (node.stitch === 'dec' || pCount === 2) {
          rawPush[k] = -0.55;
        } else if (node.stitch === 'dec3' || pCount >= 3) {
          rawPush[k] = -0.95;
        } else {
          rawPush[k] = 0;
        }
      }

      // Smooth rawPush locally across anchored neighbors so gussets bulge smoothly
      let smoothPush = new Float32Array(rawPush);
      const nextSmooth = new Float32Array(n);
      for (let pass = 0; pass < 2; pass += 1) {
        for (let k = 0; k < n; k += 1) {
          if (!isAnchored[k]) {
            nextSmooth[k] = 0;
            continue;
          }
          const prevIdx = (k - 1 + n) % n;
          const nextIdx = (k + 1) % n;
          let sum = smoothPush[k] * 0.5;
          let w = 0.5;
          if (isAnchored[prevIdx]) {
            sum += smoothPush[prevIdx] * 0.25;
            w += 0.25;
          }
          if (isAnchored[nextIdx]) {
            sum += smoothPush[nextIdx] * 0.25;
            w += 0.25;
          }
          nextSmooth[k] = sum / w;
        }
        smoothPush.set(nextSmooth);
      }

      // Place anchored nodes relative to their parents
      for (let k = 0; k < n; k += 1) {
        if (!isAnchored[k]) continue;
        const node = rowNodes[k];
        const push = smoothPush[k] * 1.15;
        const nextR = Math.max(0.42, parentR[k] + push);
        const dr = nextR - parentR[k];
        const isSharpTurn = node.loop === 'blo' || node.loop === 'flo';

        let dy: number;
        if (isSharpTurn && Math.abs(dr) < 0.2) {
          dy = node.height;
        } else {
          const clampedDr = clamp(dr, -0.85 * node.height, 0.85 * node.height);
          dy = Math.sqrt(Math.max(0.18, node.height * node.height - clampedDr * clampedDr));
        }

        const idx = node.id * 3;
        positions[idx] = nextR * Math.cos(targetAngle[k]);
        positions[idx + 1] = parentY[k] + dy;
        positions[idx + 2] = nextR * Math.sin(targetAngle[k]);
      }

      // Place unanchored chain-bridge nodes (e.g. `ch 4` bridging over `sk 14`)
      for (let k = 0; k < n; k += 1) {
        if (isAnchored[k]) continue;
        // Find nearest anchored neighbors left and right around the ring
        let leftStep = 1;
        while (leftStep < n && !isAnchored[(k - leftStep + n) % n]) leftStep += 1;
        let rightStep = 1;
        while (rightStep < n && !isAnchored[(k + rightStep) % n]) rightStep += 1;

        const leftIdx = (k - leftStep + n) % n;
        const rightIdx = (k + rightStep) % n;

        const node = rowNodes[k];
        const idx = node.id * 3;

        if (!isAnchored[leftIdx] || !isAnchored[rightIdx]) {
          // Entire row is unanchored fallback
          const radius = Math.max(0.45, n / (2 * Math.PI));
          const theta = (k / n) * Math.PI * 2;
          positions[idx] = radius * Math.cos(theta);
          positions[idx + 1] = r * node.height;
          positions[idx + 2] = radius * Math.sin(theta);
          continue;
        }

        const t = leftStep / (leftStep + rightStep);
        const l3 = rowNodes[leftIdx].id * 3;
        const r3 = rowNodes[rightIdx].id * 3;

        let x = positions[l3] * (1 - t) + positions[r3] * t;
        const y = positions[l3 + 1] * (1 - t) + positions[r3 + 1] * t;
        let z = positions[l3 + 2] * (1 - t) + positions[r3 + 2] * t;

        // Gentle outward arch over the open thumbhole
        const rLen = Math.hypot(x, z);
        if (rLen > 1e-4) {
          const arch = 0.12 * Math.sin(Math.PI * t);
          x += (x / rLen) * arch;
          z += (z / rLen) * arch;
        }

        positions[idx] = x;
        positions[idx + 1] = y;
        positions[idx + 2] = z;
      }
    }
  } else {
    let y = 0;
    for (let r = 0; r < rows.length; r += 1) {
      const rowNodes = rows[r];
      const n = rowNodes.length;
      if (n === 0) continue;

      let heightSum = 0;
      for (const node of rowNodes) {
        heightSum += node.height;
      }
      const avgHeight = heightSum / n;

      if (r > 0) {
        y += avgHeight;
      }

      const isReversed = r % 2 === 1;
      for (let k = 0; k < n; k += 1) {
        const node = rowNodes[k];
        const xIdx = isReversed ? n - 1 - k : k;
        const idx = node.id * 3;
        positions[idx] = xIdx - (n - 1) / 2;
        positions[idx + 1] = y;
        positions[idx + 2] = 0.02 * Math.sin(k * 1.3 + r * 0.7);
      }
    }
  }

  // Step B: Fast Float32Array damped spring relaxation
  const defaultIterations = count <= 1000 ? 75 : count <= 2000 ? 50 : 28;
  const iterations = Math.max(0, options?.iterations ?? defaultIterations);

  if (iterations > 0 && graph.edges.length > 0) {
    const deltas = new Float32Array(count * 3);
    const weights = new Float32Array(count);
    const maxStep = 0.22;
    const damping = 0.65;

    for (let iter = 0; iter < iterations; iter += 1) {
      deltas.fill(0);
      weights.fill(0);

      for (let e = 0; e < graph.edges.length; e += 1) {
        const edge = graph.edges[e];
        const a3 = edge.a * 3;
        const b3 = edge.b * 3;

        const dx = positions[b3] - positions[a3];
        const dy = positions[b3 + 1] - positions[a3 + 1];
        const dz = positions[b3 + 2] - positions[a3 + 2];

        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < 1e-8) continue;

        const dist = Math.sqrt(distSq);
        const factor = ((dist - edge.restLength) / dist) * 0.5 * edge.stiffness;

        const fx = dx * factor;
        const fy = dy * factor;
        const fz = dz * factor;

        deltas[a3] += fx;
        deltas[a3 + 1] += fy;
        deltas[a3 + 2] += fz;
        weights[edge.a] += edge.stiffness;

        deltas[b3] -= fx;
        deltas[b3 + 1] -= fy;
        deltas[b3 + 2] -= fz;
        weights[edge.b] += edge.stiffness;
      }

      for (let i = 0; i < count; i += 1) {
        const w = weights[i];
        if (w <= 1e-6) continue;
        const i3 = i * 3;
        const invW = damping / w;

        const sx = clamp(deltas[i3] * invW, -maxStep, maxStep);
        const sy = clamp(deltas[i3 + 1] * invW, -maxStep, maxStep);
        const sz = clamp(deltas[i3 + 2] * invW, -maxStep, maxStep);

        positions[i3] += sx;
        positions[i3 + 1] += sy;
        positions[i3 + 2] += sz;
      }
    }
  }

  // Step C: Recenter around bounding-box center & compute bounds
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    const x = positions[i3];
    const y = positions[i3 + 1];
    const z = positions[i3 + 2];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }

  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const cz = (minZ + maxZ) * 0.5;

  let maxRadiusSq = 0;
  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    const x = positions[i3] - cx;
    const y = positions[i3 + 1] - cy;
    const z = positions[i3 + 2] - cz;
    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;
    const rSq = x * x + y * y + z * z;
    if (rSq > maxRadiusSq) maxRadiusSq = rSq;
  }

  // Step D: Compute orthonormal-friendly unit tangents & ups for InstancedMesh frames
  for (let i = 0; i < count; i += 1) {
    const node = graph.nodes[i];
    const i3 = i * 3;
    const px = positions[i3];
    const py = positions[i3 + 1];
    const pz = positions[i3 + 2];

    // Tangent along the row: next - prev
    let tx = 1;
    let ty = 0;
    let tz = 0;
    if (node.nextInRowId !== null && node.prevInRowId !== null && node.nextInRowId !== node.prevInRowId) {
      const n3 = node.nextInRowId * 3;
      const p3 = node.prevInRowId * 3;
      tx = positions[n3] - positions[p3];
      ty = positions[n3 + 1] - positions[p3 + 1];
      tz = positions[n3 + 2] - positions[p3 + 2];
    } else if (node.nextInRowId !== null) {
      const n3 = node.nextInRowId * 3;
      tx = positions[n3] - px;
      ty = positions[n3 + 1] - py;
      tz = positions[n3 + 2] - pz;
    } else if (node.prevInRowId !== null) {
      const p3 = node.prevInRowId * 3;
      tx = px - positions[p3];
      ty = py - positions[p3 + 1];
      tz = pz - positions[p3 + 2];
    } else if (graph.isInTheRound) {
      tx = -pz;
      ty = 0;
      tz = px;
    }

    const tLen = Math.hypot(tx, ty, tz);
    if (tLen > 1e-6) {
      tx /= tLen;
      ty /= tLen;
      tz /= tLen;
    } else {
      tx = 1;
      ty = 0;
      tz = 0;
    }

    // Up vector from average parent to node
    let ux = 0;
    let uy = 1;
    let uz = 0;
    if (node.parentIds.length > 0) {
      let apx = 0;
      let apy = 0;
      let apz = 0;
      for (const pid of node.parentIds) {
        const p3 = pid * 3;
        apx += positions[p3];
        apy += positions[p3 + 1];
        apz += positions[p3 + 2];
      }
      apx /= node.parentIds.length;
      apy /= node.parentIds.length;
      apz /= node.parentIds.length;
      ux = px - apx;
      uy = py - apy;
      uz = pz - apz;
    } else if (graph.isInTheRound) {
      // Outward radial + slight upward tilt for magic ring stitches
      const rLen = Math.hypot(px, pz);
      if (rLen > 1e-6) {
        ux = px / rLen;
        uy = 0.65;
        uz = pz / rLen;
      }
    }

    // Gram-Schmidt orthogonalize up against tangent
    const dot = ux * tx + uy * ty + uz * tz;
    ux -= dot * tx;
    uy -= dot * ty;
    uz -= dot * tz;

    const uLen = Math.hypot(ux, uy, uz);
    if (uLen > 1e-6) {
      ux /= uLen;
      uy /= uLen;
      uz /= uLen;
    } else {
      // Fallback orthogonal vector
      ux = Math.abs(ty) < 0.9 ? 0 : 1;
      uy = Math.abs(ty) < 0.9 ? 1 : 0;
      uz = 0;
      const d2 = ux * tx + uy * ty + uz * tz;
      ux -= d2 * tx;
      uy -= d2 * ty;
      uz -= d2 * tz;
      const l2 = Math.hypot(ux, uy, uz) || 1;
      ux /= l2;
      uy /= l2;
      uz /= l2;
    }

    tangents[i3] = tx;
    tangents[i3 + 1] = ty;
    tangents[i3 + 2] = tz;

    ups[i3] = ux;
    ups[i3 + 1] = uy;
    ups[i3 + 2] = uz;
  }

  return {
    positions,
    tangents,
    ups,
    bounds: {
      min: [minX - cx, minY - cy, minZ - cz],
      max: [maxX - cx, maxY - cy, maxZ - cz],
      radius: Math.max(0.75, Math.sqrt(maxRadiusSq)),
    },
    iterations,
    solveTimeMs: nowMs() - startMs,
  };
}
