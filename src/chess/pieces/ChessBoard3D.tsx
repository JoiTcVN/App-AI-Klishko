import {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {BOARD_THEMES} from '../assets/witcherPieceManifest';
import {BOARD_FILES, BOARD_RANKS, BoardCellState} from '../logic/chessEngineWrapper';
import {BoardThemeId, PieceColor, PieceRenderMode} from '../types/chess';
import {disposeObject3D, loadCustomOrProceduralPiece} from './witcher3dModels';

interface ChessBoard3DProps {
  cells: Record<string, BoardCellState>;
  boardTheme: BoardThemeId;
  pieceMode: PieceRenderMode;
  flipped: boolean;
  selectedSquare: string | null;
  legalTargets: string[];
  lastMove?: {from: string; to: string} | null;
  checkSquare?: string | null;
  animationEnabled: boolean;
  onSquareClick: (square: string) => void;
  onSwitchTo2D?: () => void;
}

type CameraPreset = 'white' | 'black' | 'top';

function squareToWorld(square: string): THREE.Vector3 {
  const fileIdx = BOARD_FILES.indexOf(square[0] as (typeof BOARD_FILES)[number]);
  const rankNum = Number(square[1]); // 1..8
  const x = fileIdx - 3.5;
  const z = 4.5 - rankNum; // rank 1 -> +3.5 (White bottom), rank 8 -> -3.5 (Black top)
  return new THREE.Vector3(x, 0, z);
}

export function ChessBoard3D({
  cells,
  boardTheme,
  pieceMode,
  flipped,
  selectedSquare,
  legalTargets,
  lastMove,
  checkSquare,
  animationEnabled,
  onSquareClick,
  onSwitchTo2D,
}: ChessBoard3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>(flipped ? 'black' : 'white');

  const onSquareClickRef = useRef(onSquareClick);
  onSquareClickRef.current = onSquareClick;

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    piecesLayer: THREE.Group;
    markersLayer: THREE.Group;
    squareMeshes: Map<string, THREE.Mesh>;
    pieceGroups: Map<string, {group: THREE.Group; key: string; targetPos: THREE.Vector3}>;
    requestRender: () => void;
  } | null>(null);

  useEffect(() => {
    setCameraPreset(flipped ? 'black' : 'white');
  }, [flipped]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('Trình duyệt không khởi tạo được WebGL cho chế độ 3D.');
      return;
    }

    const gl = renderer.getContext();
    const debugInfo = gl?.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftware = /swiftshader|llvmpipe|microsoft basic/i.test(rendererStr);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftware ? 1.5 : 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftware;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('Ngữ cảnh đồ họa WebGL tạm thời bị gián đoạn.');
    };
    const onContextRestored = () => {
      setWebglError(null);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d0c0b);
    scene.fog = new THREE.FogExp2(0x0d0c0b, 0.032);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      100,
    );
    camera.position.set(0, 7.6, flipped ? -7.6 : 7.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 5.2;
    controls.maxDistance = 15;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.target.set(0, 0.2, 0);
    controls.update();

    // Three-point Gothic torchlight + moonlight studio rig
    const ambient = new THREE.AmbientLight(0xd6cbb8, 0.45);
    const keyTorch = new THREE.DirectionalLight(0xffdfb4, 1.85);
    keyTorch.position.set(5.5, 9.5, 5.5);
    keyTorch.castShadow = !isSoftware;
    keyTorch.shadow.mapSize.set(1024, 1024);
    const fillMoon = new THREE.DirectionalLight(0x8aa2c8, 0.72);
    fillMoon.position.set(-6, 5, -5);
    const rimGold = new THREE.PointLight(0xa58a56, 1.35, 18);
    rimGold.position.set(0, 4.5, -6);
    scene.add(ambient, keyTorch, fillMoon, rimGold);

    // Carved board base & metallic rim
    const theme = BOARD_THEMES[boardTheme];
    const frameMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.rimBg),
      roughness: 0.75,
      metalness: 0.25,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xa58a56,
      roughness: 0.38,
      metalness: 0.75,
    });
    const pedestalSlab = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.34, 8.8), frameMat);
    pedestalSlab.position.y = -0.175;
    pedestalSlab.receiveShadow = true;
    scene.add(pedestalSlab);

    const borderRim = new THREE.Mesh(new THREE.BoxGeometry(8.92, 0.08, 8.92), trimMat);
    borderRim.position.y = -0.02;
    scene.add(borderRim);

    const squareMeshes = new Map<string, THREE.Mesh>();
    const lightMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.lightSquare),
      roughness: 0.76,
      metalness: 0.08,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.darkSquare),
      roughness: 0.82,
      metalness: 0.1,
    });

    for (const rank of BOARD_RANKS) {
      for (const file of BOARD_FILES) {
        const sq = `${file}${rank}`;
        const fileIdx = BOARD_FILES.indexOf(file);
        const rankIdx = Number(rank) - 1;
        const isLight = (fileIdx + rankIdx) % 2 === 1;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 1), isLight ? lightMat : darkMat);
        const pos = squareToWorld(sq);
        mesh.position.set(pos.x, -0.01, pos.z);
        mesh.receiveShadow = true;
        mesh.userData.square = sq;
        squareMeshes.set(sq, mesh);
        scene.add(mesh);
      }
    }

    const markersLayer = new THREE.Group();
    const piecesLayer = new THREE.Group();
    scene.add(markersLayer, piecesLayer);

    let rafId = 0;
    let animating = false;
    let disposed = false;
    const clock = new THREE.Clock();

    const pieceGroups = new Map<string, {group: THREE.Group; key: string; targetPos: THREE.Vector3}>();

    const tick = () => {
      if (disposed) return;
      rafId = 0;
      const dt = Math.min(clock.getDelta(), 0.1);
      let stillMoving = controls.update();

      pieceGroups.forEach((entry) => {
        const dist = entry.group.position.distanceTo(entry.targetPos);
        if (dist > 0.005) {
          entry.group.position.x = THREE.MathUtils.damp(entry.group.position.x, entry.targetPos.x, 14, dt);
          entry.group.position.z = THREE.MathUtils.damp(entry.group.position.z, entry.targetPos.z, 14, dt);
          stillMoving = true;
        } else {
          entry.group.position.copy(entry.targetPos);
        }
      });

      renderer.render(scene, camera);
      if (stillMoving) {
        animating = true;
        rafId = requestAnimationFrame(tick);
      } else {
        animating = false;
      }
    };

    const requestRender = () => {
      if (disposed || animating) return;
      animating = true;
      clock.getDelta();
      rafId = requestAnimationFrame(tick);
    };

    controls.addEventListener('change', requestRender);

    // Raycast click-to-select/move
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = {x: 0, y: 0};

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = {x: e.clientX, y: e.clientY};
    };

    const handlePointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 7) return; // Drag orbit, not click
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects([...Array.from(squareMeshes.values()), ...piecesLayer.children], true);
      for (const hit of hits) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj) {
          if (typeof obj.userData?.square === 'string') {
            onSquareClickRef.current(obj.userData.square);
            return;
          }
          obj = obj.parent;
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const ro = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    sceneRefs.current = {
      scene,
      camera,
      controls,
      piecesLayer,
      markersLayer,
      squareMeshes,
      pieceGroups,
      requestRender,
    };

    requestRender();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      disposeObject3D(scene);
      envTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      sceneRefs.current = null;
    };
  }, [boardTheme]);

  // Camera preset moves
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    if (cameraPreset === 'white') {
      refs.camera.position.set(0, 7.6, 7.6);
    } else if (cameraPreset === 'black') {
      refs.camera.position.set(0, 7.6, -7.6);
    } else {
      refs.camera.position.set(0, 11.4, 0.4);
    }
    refs.controls.target.set(0, 0.2, 0);
    refs.controls.update();
    refs.requestRender();
  }, [cameraPreset]);

  // Sync pieces into 3D scene
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    let cancelled = false;

    const syncPieces = async () => {
      const nextEntries = new Map<string, BoardCellState>();
      for (const cell of Object.values(cells)) {
        nextEntries.set(cell.square, cell);
      }

      // Remove captured or replaced squares cleanly
      for (const [sq, existing] of Array.from(refs.pieceGroups.entries())) {
        const nextCell = nextEntries.get(sq);
        if (!nextCell || `${nextCell.slotId}-${nextCell.color}-${nextCell.type}-${pieceMode}` !== existing.key) {
          refs.piecesLayer.remove(existing.group);
          disposeObject3D(existing.group);
          refs.pieceGroups.delete(sq);
        }
      }

      for (const cell of nextEntries.values()) {
        const key = `${cell.slotId}-${cell.color}-${cell.type}-${pieceMode}`;
        if (refs.pieceGroups.has(cell.square)) {
          const existing = refs.pieceGroups.get(cell.square)!;
          existing.targetPos = squareToWorld(cell.square);
          existing.group.userData.square = cell.square;
          if (!animationEnabled) existing.group.position.copy(existing.targetPos);
          continue;
        }
        const group = await loadCustomOrProceduralPiece(
          cell.slotId,
          cell.color,
          cell.type,
          pieceMode === 'classic' ? 'classic' : '3d',
        );
        if (cancelled) {
          disposeObject3D(group);
          return;
        }
        const pos = squareToWorld(cell.square);
        group.position.copy(pos);
        if (cell.color === 'b') {
          group.rotation.y = Math.PI;
        }
        group.userData.square = cell.square;
        refs.piecesLayer.add(group);
        refs.pieceGroups.set(cell.square, {group, key, targetPos: pos});
      }

      refs.requestRender();
    };

    void syncPieces();
    return () => {
      cancelled = true;
    };
  }, [cells, pieceMode, animationEnabled]);

  // Sync markers (selection, legal moves, last move, check)
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    while (refs.markersLayer.children.length > 0) {
      const child = refs.markersLayer.children[0];
      refs.markersLayer.remove(child);
      disposeObject3D(child);
    }

    const addRing = (square: string, colorHex: number, radius = 0.4, opacity = 0.85) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(radius * 0.72, radius, 24),
        new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity,
          side: THREE.DoubleSide,
        }),
      );
      const pos = squareToWorld(square);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, 0.028, pos.z);
      ring.userData.square = square;
      refs.markersLayer.add(ring);
    };

    if (lastMove) {
      addRing(lastMove.from, 0xa58a56, 0.44, 0.45);
      addRing(lastMove.to, 0xa58a56, 0.44, 0.6);
    }
    if (selectedSquare) {
      addRing(selectedSquare, 0xe6e0d2, 0.46, 0.92);
    }
    for (const target of legalTargets) {
      const hasPiece = Boolean(cells[target]);
      if (hasPiece) {
        addRing(target, 0x8f1d1d, 0.43, 0.88);
      } else {
        const dot = new THREE.Mesh(
          new THREE.CircleGeometry(0.14, 16),
          new THREE.MeshBasicMaterial({color: 0xa58a56, transparent: true, opacity: 0.82}),
        );
        const pos = squareToWorld(target);
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(pos.x, 0.03, pos.z);
        dot.userData.square = target;
        refs.markersLayer.add(dot);
      }
    }
    if (checkSquare) {
      addRing(checkSquare, 0xb91c1c, 0.48, 0.95);
    }

    refs.requestRender();
  }, [selectedSquare, legalTargets, lastMove, checkSquare, cells]);

  if (webglError) {
    return (
      <div className="flex aspect-square w-full flex-col items-center justify-center gap-3 rounded-xl border border-[#A58A56]/30 bg-[#141414] p-6 text-center text-[#E6E0D2]">
        <p className="text-sm font-medium">{webglError}</p>
        {onSwitchTo2D && (
          <button
            type="button"
            onClick={onSwitchTo2D}
            className="rounded-lg border border-[#A58A56] bg-[#202020] px-4 py-2 text-xs font-semibold text-[#E6E0D2] hover:bg-[#2c2c2c] cursor-pointer"
          >
            Chuyển sang chế độ 2D
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-[#A58A56]/35 bg-[#101010] shadow-2xl">
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-auto absolute top-3 left-3 flex flex-wrap items-center gap-1.5 rounded-lg border border-white/10 bg-black/65 p-1 text-[11px] text-[#E6E0D2]">
        <button
          type="button"
          onClick={() => setCameraPreset('white')}
          className={`rounded px-2 py-1 font-medium transition-colors cursor-pointer ${
            cameraPreset === 'white' ? 'bg-[#A58A56] text-[#101010]' : 'hover:bg-white/10'
          }`}
        >
          Góc Trắng
        </button>
        <button
          type="button"
          onClick={() => setCameraPreset('black')}
          className={`rounded px-2 py-1 font-medium transition-colors cursor-pointer ${
            cameraPreset === 'black' ? 'bg-[#A58A56] text-[#101010]' : 'hover:bg-white/10'
          }`}
        >
          Góc Đen
        </button>
        <button
          type="button"
          onClick={() => setCameraPreset('top')}
          className={`rounded px-2 py-1 font-medium transition-colors cursor-pointer ${
            cameraPreset === 'top' ? 'bg-[#A58A56] text-[#101010]' : 'hover:bg-white/10'
          }`}
        >
          Từ trên cao
        </button>
      </div>
      <div className="pointer-events-none absolute bottom-2.5 right-3 rounded bg-black/55 px-2.5 py-1 text-[11px] text-[#B8B8B8]">
        Kéo chuột để xoay góc nhìn · Cuộn để phóng to/thu nhỏ · Nhấn quân để đi
      </div>
    </div>
  );
}
