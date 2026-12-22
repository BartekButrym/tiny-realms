import { useThree } from '@react-three/fiber';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Mesh, MeshStandardMaterial, type Group } from 'three';

/**
 * Shows its children once the graphics card has their textures and shaders. They appear while the
 * hero walks, and doing that work in the first frame that draws them would make it stutter.
 */
export function ShowWhenReady({ children }: { readonly children: ReactNode }) {
  const { gl, camera, scene } = useThree();
  const group = useRef<Group>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const root = group.current;
    if (!root) return;
    let current = true;
    root.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      const materials: unknown[] = Array.isArray(child.material)
        ? child.material
        : [child.material];
      for (const material of materials) {
        if (material instanceof MeshStandardMaterial && material.map) gl.initTexture(material.map);
      }
    });
    void gl.compileAsync(root, camera, scene).finally(() => {
      if (current) setReady(true);
    });
    return () => {
      current = false;
    };
  }, [gl, camera, scene]);

  return (
    <group ref={group} visible={ready}>
      {children}
    </group>
  );
}
