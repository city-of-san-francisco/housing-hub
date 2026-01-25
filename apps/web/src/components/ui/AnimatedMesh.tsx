'use client';

import { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { MeshDistortMaterial } from '@react-three/drei';
import * as THREE from 'three';

interface MeshSphereProps {
  isActive?: boolean;
  color?: string;
  secondaryColor?: string;
}

function MeshSphere({ isActive = false, color = '#c4451c', secondaryColor = '#2dd4bf' }: MeshSphereProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  // Animated distortion and rotation
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.x = state.clock.elapsedTime * 0.12;
      meshRef.current.rotation.y = state.clock.elapsedTime * 0.18;

      // More distortion when active
      if (materialRef.current) {
        const targetDistort = isActive ? 0.5 : 0.25;
        const currentDistort = (materialRef.current as unknown as { distort: number }).distort;
        (materialRef.current as unknown as { distort: number }).distort =
          currentDistort + (targetDistort - currentDistort) * 0.05;
      }
    }
  });

  const gradientColor = useMemo(() => {
    return new THREE.Color(color);
  }, [color]);

  return (
    <mesh ref={meshRef} scale={isActive ? 1.1 : 1}>
      <icosahedronGeometry args={[1.5, 8]} />
      <MeshDistortMaterial
        ref={materialRef as never}
        color={gradientColor}
        emissive={secondaryColor}
        emissiveIntensity={0.25}
        roughness={0.3}
        metalness={0.7}
        distort={0.25}
        speed={isActive ? 3 : 1.5}
        wireframe
        transparent
        opacity={0.85}
      />
    </mesh>
  );
}

interface AnimatedMeshProps {
  isActive?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function AnimatedMesh({ isActive = false, className = '', size = 'md' }: AnimatedMeshProps) {
  const sizeClasses = {
    sm: 'w-32 h-32',
    md: 'w-48 h-48',
    lg: 'w-64 h-64'
  };

  return (
    <div className={`${sizeClasses[size]} ${className}`}>
      <Canvas
        camera={{ position: [0, 0, 4], fov: 50 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.4} />
        <pointLight position={[10, 10, 10]} intensity={1} color="#c4451c" />
        <pointLight position={[-10, -10, -10]} intensity={0.5} color="#2dd4bf" />
        <pointLight position={[0, 10, 0]} intensity={0.3} color="#22c55e" />
        <MeshSphere isActive={isActive} />
      </Canvas>
    </div>
  );
}

// Simpler CSS-based animated mesh for lighter weight usage
export function AnimatedMeshCSS({ isActive = false, className = '' }: { isActive?: boolean; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      {/* Outer rotating ring - Bridge Red */}
      <div
        className={`absolute inset-0 rounded-full border-2 border-[var(--bridge-red)] opacity-30 ${
          isActive ? 'animate-spin' : ''
        }`}
        style={{ animationDuration: '10s' }}
      />

      {/* Middle pulsing ring - Teal */}
      <div
        className={`absolute inset-4 rounded-full border border-[var(--teal)] opacity-40 ${
          isActive ? 'animate-pulse' : ''
        }`}
      />

      {/* Inner gradient sphere */}
      <div
        className={`absolute inset-8 rounded-full bg-gradient-to-br from-[var(--bridge-red)] via-[var(--teal)] to-[var(--nature-green)] opacity-50 blur-sm ${
          isActive ? 'animate-pulse' : ''
        }`}
      />

      {/* Core glow */}
      <div
        className="absolute inset-12 rounded-full bg-[var(--bridge-red)] opacity-30 blur-xl"
      />
    </div>
  );
}
