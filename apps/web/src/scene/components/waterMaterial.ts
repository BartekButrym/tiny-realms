import { Color, MeshStandardMaterial, type WebGLProgramParametersWithUniforms } from 'three';

export type WaterLook = {
  readonly shallow: string;
  readonly deep: string;
  readonly foam: string;
  /** How much of the foam and of the glints on the waves there is, 0 to 1. */
  readonly sparkle: number;
};

/**
 * A matte material, so that sun, shadows and fog fall on the water as on the ground. The geometry
 * needs an attribute `aDepth`: how far each point is from the bank. `time` runs in seconds.
 */
export function createWaterMaterial(
  time: { value: number },
  look: WaterLook,
): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 1, metalness: 0 });
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uTime = time;
    shader.uniforms.uShallow = { value: new Color(look.shallow) };
    shader.uniforms.uDeep = { value: new Color(look.deep) };
    shader.uniforms.uFoam = { value: new Color(look.foam) };
    shader.uniforms.uSparkle = { value: look.sparkle };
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
        uniform float uSparkle;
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
        diffuseColor.rgb = mix(water, uFoam, uSparkle * max(foam * 0.75, crest * 0.35));`,
      );
  };
  return material;
}
