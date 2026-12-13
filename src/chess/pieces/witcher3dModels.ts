import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {CUSTOM_PIECE_ASSETS, WITCHER_PIECE_IDENTITIES} from '../assets/witcherPieceManifest';
import {PieceColor, PieceRenderMode, PieceType, WitcherCharacterId} from '../types/chess';

const gltfLoader = new GLTFLoader();

function createPedestalGroup(color: PieceColor, isKing: boolean): THREE.Group {
  const group = new THREE.Group();
  const radius = isKing ? 0.38 : 0.34;
  const stoneMat = new THREE.MeshStandardMaterial({
    color: color === 'w' ? 0xd9d1c0 : 0x1f1f22,
    roughness: 0.72,
    metalness: 0.12,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: color === 'w' ? 0xa58a56 : 0x6b2020,
    roughness: 0.4,
    metalness: 0.65,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.94, radius, 0.11, 16), stoneMat);
  base.position.y = 0.055;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.9, 0.02, 8, 16), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.11;
  group.add(rim);

  return group;
}

export function buildProceduralWitcher3DPiece(
  slotId: WitcherCharacterId,
  color: PieceColor,
  type: PieceType,
  mode: PieceRenderMode,
): THREE.Group {
  const root = new THREE.Group();
  const isWhite = color === 'w';
  root.add(createPedestalGroup(color, type === 'k'));

  const armorMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xc7c2b8 : 0x2b2d33,
    roughness: 0.42,
    metalness: 0.62,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0x4b4338 : 0x1a1a1d,
    roughness: 0.75,
    metalness: 0.15,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xe6e0d2 : 0xb8b8b8,
    roughness: 0.55,
    metalness: 0.1,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xa58a56,
    roughness: 0.35,
    metalness: 0.8,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0x8f1d1d,
    roughness: 0.4,
    metalness: 0.25,
    emissive: 0x3b0808,
    emissiveIntensity: 0.5,
  });
  const violetMat = new THREE.MeshStandardMaterial({
    color: 0x7e22ce,
    roughness: 0.25,
    metalness: 0.2,
    emissive: 0x581c87,
    emissiveIntensity: 0.65,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.3,
    metalness: 0.1,
    emissive: 0xb45309,
    emissiveIntensity: 0.65,
  });

  if (mode === 'classic') {
    const heightMap: Record<PieceType, number> = {p: 0.56, r: 0.68, n: 0.72, b: 0.78, q: 0.92, k: 1.05};
    const h = heightMap[type];
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.24, h * 0.68, 16),
      isWhite ? boneMat : armorMat,
    );
    shaft.position.y = 0.11 + (h * 0.68) / 2;
    shaft.castShadow = true;
    root.add(shaft);

    const head = new THREE.Mesh(
      type === 'r'
        ? new THREE.CylinderGeometry(0.19, 0.17, 0.2, 8)
        : new THREE.SphereGeometry(type === 'k' || type === 'q' ? 0.16 : 0.13, 14, 12),
      isWhite ? boneMat : armorMat,
    );
    head.position.y = 0.11 + h * 0.74;
    head.castShadow = true;
    root.add(head);

    if (type === 'k') {
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.05), goldMat);
      crossV.position.y = 0.11 + h * 0.95;
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.05), goldMat);
      crossH.position.y = 0.11 + h * 0.96;
      root.add(crossV, crossH);
    }
    return root;
  }

  // Character 3D Composite Figurines
  const identity = WITCHER_PIECE_IDENTITIES[slotId];
  const variant = identity?.variantIndex ?? 0;

  if (slotId === 'geralt') {
    // Tallest White Wolf Commander with twin crossed swords & crown
    const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.29, 0.66, 12), bodyMat);
    cloak.position.y = 0.44;
    cloak.castShadow = true;
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.22), armorMat);
    chest.position.y = 0.66;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), boneMat);
    head.position.y = 0.94;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.07, 6), goldMat);
    crown.position.y = 1.04;
    const medallion = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), goldMat);
    medallion.position.set(0, 0.72, 0.12);

    const sword1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.65, 0.02), boneMat);
    sword1.position.set(0.02, 0.78, -0.14);
    sword1.rotation.z = 0.42;
    const sword2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.65, 0.02), armorMat);
    sword2.position.set(-0.02, 0.78, -0.15);
    sword2.rotation.z = -0.42;

    root.add(cloak, chest, head, crown, medallion, sword1, sword2);
  } else if (slotId === 'yennefer') {
    const gown = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.68, 14), new THREE.MeshStandardMaterial({color: 0x16161a, roughness: 0.6}));
    gown.position.y = 0.45;
    gown.castShadow = true;
    const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.28, 12), armorMat);
    bodice.position.y = 0.66;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), boneMat);
    head.position.y = 0.88;
    const tiara = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 12), goldMat);
    tiara.rotation.x = Math.PI / 2;
    tiara.position.y = 0.97;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), violetMat);
    orb.position.set(0.22, 0.72, 0.12);
    root.add(gown, bodice, head, tiara, orb);
  } else if (slotId === 'triss' || slotId === 'vesemir') {
    const isTriss = slotId === 'triss';
    const robe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.26, 0.6, 12),
      isTriss ? new THREE.MeshStandardMaterial({color: 0x24362e, roughness: 0.65}) : bodyMat,
    );
    robe.position.y = 0.41;
    robe.castShadow = true;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      isTriss ? new THREE.MeshStandardMaterial({color: 0x9b3721, roughness: 0.5}) : boneMat,
    );
    head.position.y = 0.8;
    if (isTriss) {
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.72, 8), goldMat);
      staff.position.set(0.2, 0.47, 0.08);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), flameMat);
      flame.position.set(-0.2, 0.67, 0.1);
      root.add(robe, head, staff, flame);
    } else {
      const pauldronL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), armorMat);
      pauldronL.position.set(-0.18, 0.66, 0);
      const pauldronR = pauldronL.clone();
      pauldronR.position.x = 0.18;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 0.02), boneMat);
      blade.position.set(0.22, 0.56, 0.08);
      root.add(robe, head, pauldronL, pauldronR, blade);
    }
  } else if (slotId.startsWith('wolf_rider_') || slotId.startsWith('wild_hunt_rider_')) {
    const isMonster = color === 'b';
    const steedMat = isMonster
      ? new THREE.MeshStandardMaterial({color: 0x1a1b20, roughness: 0.65, metalness: 0.3})
      : new THREE.MeshStandardMaterial({color: 0xbcb3a2, roughness: 0.65});
    const horseBody = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.44), steedMat);
    horseBody.position.set(0, 0.36, 0);
    horseBody.castShadow = true;
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.28, 0.16), steedMat);
    neck.position.set(0, 0.54, 0.16);
    neck.rotation.x = -0.32;
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.2), steedMat);
    snout.position.set(0, 0.64, 0.25);
    snout.rotation.x = 0.4;
    const rider = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.28, 10), isMonster ? armorMat : bodyMat);
    rider.position.set(0, 0.58, -0.02);
    const riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), isMonster ? crimsonMat : boneMat);
    riderHead.position.set(0, 0.77, -0.02);
    const weapon = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.62, 6), variant === 0 ? goldMat : boneMat);
    weapon.position.set(0.16, 0.66, 0.06);
    weapon.rotation.x = 0.35;
    root.add(horseBody, neck, snout, rider, riderHead, weapon);
  } else if (slotId.startsWith('kaer_morhen_') || slotId === 'golem' || slotId === 'cyclops') {
    if (color === 'w') {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.56, 8), armorMat);
      tower.position.y = 0.39;
      tower.castShadow = true;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.21, 0.12, 8), boneMat);
      crown.position.y = 0.7;
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), variant === 0 ? flameMat : goldMat);
      beacon.position.y = 0.83;
      root.add(tower, crown, beacon);
    } else if (slotId === 'golem') {
      const monolith = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.28), armorMat);
      monolith.position.y = 0.37;
      monolith.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.2), bodyMat);
      head.position.y = 0.69;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), crimsonMat);
      core.position.set(0, 0.44, 0.15);
      root.add(monolith, head, core);
    } else {
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.48, 10), bodyMat);
      torso.position.y = 0.36;
      torso.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), armorMat);
      head.position.y = 0.68;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), crimsonMat);
      eye.position.set(0, 0.7, 0.13);
      const club = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.03, 0.52, 8), goldMat);
      club.position.set(0.23, 0.48, 0.08);
      club.rotation.z = -0.25;
      root.add(torso, head, eye, club);
    }
  } else if (slotId === 'eredin') {
    const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.72, 10), bodyMat);
    cloak.position.y = 0.47;
    cloak.castShadow = true;
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.24), armorMat);
    chest.position.y = 0.68;
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 8), armorMat);
    helm.position.y = 0.96;
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.24, 6), boneMat);
    hornL.position.set(-0.14, 1.08, 0);
    hornL.rotation.z = 0.55;
    const hornR = hornL.clone();
    hornR.position.x = 0.14;
    hornR.rotation.z = -0.55;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.76, 0.02), boneMat);
    blade.position.set(0.24, 0.62, 0.08);
    root.add(cloak, chest, helm, hornL, hornR, blade);
  } else if (slotId === 'crones') {
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.7, 10), bodyMat);
    cloak.position.y = 0.46;
    cloak.castShadow = true;
    const wickerHat = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.24, 8), goldMat);
    wickerHat.position.y = 0.86;
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.8, 8), bodyMat);
    staff.position.set(0.22, 0.5, 0.08);
    const sigil = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), crimsonMat);
    sigil.position.set(0.22, 0.91, 0.08);
    root.add(cloak, wickerHat, staff, sigil);
  } else if (slotId === 'leshen' || slotId === 'katakan') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.23, 0.62, 10), bodyMat);
    body.position.y = 0.42;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.18, 0.16), slotId === 'leshen' ? boneMat : armorMat);
    head.position.y = 0.8;
    root.add(body, head);
    if (slotId === 'leshen') {
      const antL = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.34, 6), boneMat);
      antL.position.set(-0.14, 0.96, 0);
      antL.rotation.z = 0.65;
      const antR = antL.clone();
      antR.position.x = 0.14;
      antR.rotation.z = -0.65;
      root.add(antL, antR);
    } else {
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.02), bodyMat);
      wingL.position.set(-0.22, 0.64, -0.06);
      wingL.rotation.z = 0.35;
      const wingR = wingL.clone();
      wingR.position.x = 0.22;
      wingR.rotation.z = -0.35;
      root.add(wingL, wingR);
    }
  } else if (slotId.startsWith('apprentice_')) {
    const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 0.42, 10), bodyMat);
    cloak.position.y = 0.32;
    cloak.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), boneMat);
    head.position.y = 0.6;
    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.36, 0.02), armorMat);
    sword.position.set(0.15, 0.46, 0.05);
    sword.rotation.z = variant % 2 === 0 ? -0.2 : 0.25;
    root.add(cloak, head, sword);
  } else {
    // Drowner & Ghoul Pawn Variants
    const isGhoul = slotId.startsWith('ghoul_');
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.19, 0.38, 10),
      isGhoul ? new THREE.MeshStandardMaterial({color: 0x352325, roughness: 0.7}) : new THREE.MeshStandardMaterial({color: 0x263537, roughness: 0.6}),
    );
    body.position.y = 0.3;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), isGhoul ? crimsonMat : armorMat);
    head.position.set(0, 0.54, 0.04);
    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 5), boneMat);
    spine.position.set(0, 0.48, -0.1);
    spine.rotation.x = -0.5;
    root.add(body, head, spine);
  }

  return root;
}

export async function loadCustomOrProceduralPiece(
  slotId: WitcherCharacterId,
  color: PieceColor,
  type: PieceType,
  mode: PieceRenderMode,
): Promise<THREE.Group> {
  const glbUrl = CUSTOM_PIECE_ASSETS[slotId]?.model3dGlbUrl;
  if (glbUrl && mode === '3d') {
    try {
      const gltf = await gltfLoader.loadAsync(glbUrl);
      const group = new THREE.Group();
      group.add(createPedestalGroup(color, type === 'k'));
      gltf.scene.position.y = 0.11;
      group.add(gltf.scene);
      return group;
    } catch {
      // Fallback smoothly to procedural model
    }
  }
  return buildProceduralWitcher3DPiece(slotId, color, type, mode);
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
}
