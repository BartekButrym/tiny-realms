import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  MeshStandardMaterial,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import type { Vec2 } from '@tiny-realms/engine';
import {
  LAKE,
  RIVER_EAST,
  RIVER_HALF_WIDTH,
  RIVER_WEST,
  waterDistance,
} from '../../game/world/water';

/** Just above the ground. The lake lies over the river's ends, so the two never flicker. */
const RIVER_HEIGHT = 0.03;
const LAKE_HEIGHT = 0.035;
const LAKE_RINGS = 8;
const LAKE_SECTORS = 72;
/** Points across the river, as shares of its half width. */
const RIVER_COLUMNS = [-1, -0.8, -0.5, 0, 0.5, 0.8, 1];

/** Every point of the surface knows how far it is from the bank, for the colour and the foam. */
function createSurface(): BufferGeometry {
  const positions: number[] = [];
  const depths: number[] = [];
  const indices: number[] = [];
  const add = (p: Vec2, height: number) => {
    positions.push(p.x, height, p.z);
    depths.push(Math.max(0, -waterDistance(p)));
  };
  /** Joins two rows of `count` points each, the second starting at `next`. */
  const join = (first: number, next: number, count: number) => {
    for (let i = 0; i < count - 1; i += 1) {
      indices.push(first + i, first + i + 1, next + i, first + i + 1, next + i + 1, next + i);
    }
  };

  for (const reach of [RIVER_WEST, RIVER_EAST]) {
    reach.forEach((point, i) => {
      const before = reach[i - 1] ?? point;
      const after = reach[i + 1] ?? point;
      const length = Math.hypot(after.x - before.x, after.z - before.z);
      const side = { x: -(after.z - before.z) / length, z: (after.x - before.x) / length };
      const first = positions.length / 3;
      for (const column of RIVER_COLUMNS) {
        const offset = column * RIVER_HALF_WIDTH;
        add({ x: point.x + side.x * offset, z: point.z + side.z * offset }, RIVER_HEIGHT);
      }
      if (i > 0) join(first - RIVER_COLUMNS.length, first, RIVER_COLUMNS.length);
    });
  }
  for (let ring = 0; ring <= LAKE_RINGS; ring += 1) {
    const first = positions.length / 3;
    const radius = (LAKE.radius * ring) / LAKE_RINGS;
    for (let i = 0; i <= LAKE_SECTORS; i += 1) {
      const angle = (i / LAKE_SECTORS) * Math.PI * 2;
      add(
        {
          x: LAKE.center.x + Math.cos(angle) * radius,
          z: LAKE.center.z + Math.sin(angle) * radius,
        },
        LAKE_HEIGHT,
      );
    }
    if (ring > 0) join(first - LAKE_SECTORS - 1, first, LAKE_SECTORS + 1);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute(
    'normal',
    new BufferAttribute(new Float32Array(positions.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3),
  );
  geometry.setAttribute('aDepth', new BufferAttribute(new Float32Array(depths), 1));
  geometry.setIndex(indices);
  return geometry;
}

/** A matte material, so that sun, shadows and fog fall on the water as on the ground. */
function createMaterial(time: { value: number }): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 1, metalness: 0 });
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uTime = time;
    shader.uniforms.uShallow = { value: new Color('#5f9c9a') };
    shader.uniforms.uDeep = { value: new Color('#2b5f78') };
    shader.uniforms.uFoam = { value: new Color('#d5e8e2') };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aDepth;
        varying float vDepth;
        varying vec2 vGround;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vDepth = aDepth;
        vGround = position.xz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec3 uShallow;
        uniform vec3 uDeep;
        uniform vec3 uFoam;
        varying float vDepth;
        varying vec2 vGround;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Slow waves; here and there a crest catches the light as a thin line.
        vec2 bent = vGround + 0.35 * vec2(
          sin(vGround.y * 1.3 + uTime * 0.7), cos(vGround.x * 1.1 - uTime * 0.6));
        float waves = sin(bent.x * 2.1 + bent.y * 0.8 + uTime * 0.9)
          * sin(bent.y * 2.4 - bent.x * 0.7 - uTime * 0.7);
        float line = sin(bent.x * 1.1 + bent.y * 3.4 + 1.4 * sin(bent.x * 0.9) - uTime * 0.8);
        float glint = smoothstep(0.2, 0.9, sin(bent.x * 1.5 - bent.y * 0.4 + uTime * 0.25));
        float crest = smoothstep(0.93, 1.0, line) * glint;
        vec3 water = mix(uShallow, uDeep, smoothstep(0.1, 2.2, vDepth));
        water *= 0.94 + 0.1 * waves;
        // Foam laps at the bank.
        float lap = 0.16 + 0.07 * sin(uTime * 1.4 + (vGround.x + vGround.y) * 2.3);
        float foam = 1.0 - smoothstep(lap, lap + 0.12, vDepth);
        diffuseColor.rgb = mix(water, uFoam, max(foam * 0.75, crest * 0.35));`,
      );
  };
  return material;
}

/** The river and the lake: one flat animated surface. Where it lies comes from the map data. */
export function Water() {
  const geometry = useMemo(createSurface, []);
  const time = useMemo(() => ({ value: 0 }), []);
  const material = useMemo(() => createMaterial(time), [time]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(({ clock }) => {
    time.value = clock.elapsedTime;
  });

  return <mesh name="water" geometry={geometry} material={material} receiveShadow />;
}
