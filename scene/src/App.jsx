import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { DoubleSide } from 'three'

// Starter scene: a root beer float that slowly turns.
function Float() {
  const group = useRef()
  useFrame((_, delta) => {
    group.current.rotation.y += delta * 0.5
  })

  return (
    <group ref={group}>
      {/* Glass */}
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[1, 0.8, 2.4, 48, 1, true]} />
        <meshPhysicalMaterial color="#ffffff" transmission={0.9} roughness={0.05} thickness={0.1} side={DoubleSide} />
      </mesh>
      {/* Root beer */}
      <mesh position={[0, -0.2, 0]}>
        <cylinderGeometry args={[0.95, 0.8, 1.9, 48]} />
        <meshStandardMaterial color="#4a1c0c" roughness={0.3} />
      </mesh>
      {/* Ice cream scoop */}
      <mesh position={[0, 0.95, 0]}>
        <sphereGeometry args={[0.85, 48, 32]} />
        <meshStandardMaterial color="#fff6e6" roughness={0.8} />
      </mesh>
    </group>
  )
}

export default function App() {
  return (
    <Canvas camera={{ position: [0, 1.5, 6], fov: 45 }}>
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 5, 4]} intensity={2} />
      <pointLight position={[-4, 2, -2]} intensity={20} color="#d9551c" />
      <Float />
    </Canvas>
  )
}
