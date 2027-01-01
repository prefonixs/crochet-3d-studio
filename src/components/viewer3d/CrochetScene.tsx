import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ViewInArIcon from '@mui/icons-material/ViewInAr';
import type { SolvedMesh, StitchGraph } from '../../engine';
import { CameraControls } from './CameraControls';
import {
  createStitchInstances,
  type SceneHighlight,
  type StitchInstanceBundle,
  type ViewerDisplayMode,
} from './StitchInstances';

export interface CrochetSceneProps {
  graph: StitchGraph;
  solved: SolvedMesh;
  yarnPalette: Record<string, string>;
  defaultColor: string;
  errorLines: Set<number>;
  darkMode: boolean;
  highlight?: SceneHighlight;
}

const MODE_ORDER: ViewerDisplayMode[] = ['yarn', 'both', 'graph'];

function computeCameraDistance(radius: number, fovDeg: number): number {
  const fovRad = (fovDeg * Math.PI) / 180;
  return Math.max(4.5, (radius / Math.sin(fovRad / 2)) * 1.18);
}

export function CrochetScene({
  graph,
  solved,
  yarnPalette,
  defaultColor,
  errorLines,
  darkMode,
  highlight,
}: CrochetSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const instancesRef = useRef<StitchInstanceBundle | null>(null);
  const hasFramedRef = useRef(false);
  const solvedRadiusRef = useRef(solved.bounds.radius);

  const [displayMode, setDisplayMode] = useState<ViewerDisplayMode>('yarn');
  const [autoRotate, setAutoRotate] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    solvedRadiusRef.current = solved.bounds.radius;
  }, [solved.bounds.radius]);

  const resetCameraToRadius = useCallback((radius: number) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const dist = computeCameraDistance(radius, camera.fov);
    camera.position.set(dist * 0.72, dist * 0.56, dist * 0.85);
    controls.target.set(0, 0, 0);
    controls.update();
  }, []);

  // Initialize Three.js scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL is unavailable on this device or browser.');
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(darkMode ? '#1A1715' : '#F4EFE6');

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 250);
    camera.position.set(6, 5, 8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.minDistance = 2;
    controls.maxDistance = 80;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.25;

    const onInteractStart = () => {
      controls.autoRotate = false;
      setAutoRotate(false);
    };
    controls.addEventListener('start', onInteractStart);

    // Warm 3-point craft studio lighting
    const hemi = new THREE.HemisphereLight(0xfff9f0, 0x6b5b4f, 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.35);
    keyLight.position.set(8, 12, 9);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd9e4ec, 0.65);
    fillLight.position.set(-8, 4, -6);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffe1cc, 0.45);
    rimLight.position.set(0, -6, -10);
    scene.add(rimLight);

    const instances = createStitchInstances();
    scene.add(instances.group);

    rendererRef.current = renderer;
    sceneRef.current = scene;
    cameraRef.current = camera;
    controlsRef.current = controls;
    instancesRef.current = instances;

    // Resize smoothly when the mobile split sheet expands or collapses
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.round(entry.contentRect.width));
      const h = Math.max(1, Math.round(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    observer.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      controls.removeEventListener('start', onInteractStart);
      controls.dispose();
      instances.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      instancesRef.current = null;
      hasFramedRef.current = false;
    };
    // Scene initializes once; theme/data updates are handled by effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update background color when theme changes
  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color(darkMode ? '#1A1715' : '#F4EFE6');
    }
  }, [darkMode]);

  // Sync auto-rotate toggle
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Sync display mode
  useEffect(() => {
    instancesRef.current?.setDisplayMode(displayMode);
  }, [displayMode]);

  // Sync solved stitch graph data
  useEffect(() => {
    const instances = instancesRef.current;
    if (!instances) return;
    instances.update(
      graph,
      solved,
      yarnPalette,
      defaultColor,
      errorLines,
      darkMode,
      highlight
    );

    if (graph.nodes.length > 0 && !hasFramedRef.current) {
      hasFramedRef.current = true;
      resetCameraToRadius(solved.bounds.radius);
    }
  }, [
    graph,
    solved,
    yarnPalette,
    defaultColor,
    errorLines,
    darkMode,
    highlight,
    resetCameraToRadius,
  ]);

  const handleCycleDisplayMode = () => {
    setDisplayMode((prev) => MODE_ORDER[(MODE_ORDER.indexOf(prev) + 1) % MODE_ORDER.length]);
  };

  if (webglError) {
    return (
      <Stack
        spacing={1}
        sx={{
          height: '100%',
          width: '100%',
          alignItems: 'center',
          justifyContent: 'center',
          px: 3,
          textAlign: 'center',
        }}
      >
        <ViewInArIcon sx={{ fontSize: 40, color: 'text.secondary' }} />
        <Typography variant="body2" color="text.secondary">
          {webglError}
        </Typography>
      </Stack>
    );
  }

  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <Box
        ref={containerRef}
        aria-label="Interactive 3D crochet stitch preview"
        sx={{ width: '100%', height: '100%' }}
      />

      {graph.nodes.length === 0 ? (
        <Stack
          spacing={1}
          sx={{
            position: 'absolute',
            inset: 0,
            alignItems: 'center',
            justifyContent: 'center',
            px: 3,
            pointerEvents: 'none',
            textAlign: 'center',
          }}
        >
          <ViewInArIcon sx={{ fontSize: 44, color: 'primary.main', opacity: 0.75 }} />
          <Typography variant="body2" color="text.secondary">
            Write crochet shorthand below or pick a template to preview it in 3D.
          </Typography>
        </Stack>
      ) : (
        <CameraControls
          displayMode={displayMode}
          onCycleDisplayMode={handleCycleDisplayMode}
          autoRotate={autoRotate}
          onToggleAutoRotate={() => setAutoRotate((prev) => !prev)}
          onResetCamera={() => resetCameraToRadius(solvedRadiusRef.current)}
          roundCount={graph.rowCount}
          stitchCount={graph.nodes.length}
        />
      )}
    </Box>
  );
}

export default CrochetScene;
