import { useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import Mug, { HEIGHT } from './Mug.jsx'

// Studio reflections built in code (no HDR download).
function Studio() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    scene.environmentIntensity = 0.9
    return () => {
      scene.environment = null
      env.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
  return null
}

function Controls() {
  const { camera, gl } = useThree()
  const ref = useRef()
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement)
    c.target.set(0.2, HEIGHT * 0.47, 0)
    c.enableDamping = true
    c.enablePan = false
    c.minDistance = 4
    c.maxDistance = 14
    c.minPolarAngle = 0.35
    c.maxPolarAngle = Math.PI / 2 - 0.05
    c.update()
    ref.current = c
    return () => c.dispose()
  }, [camera, gl])
  useFrame(() => ref.current?.update())
  return null
}

export default function App() {
  return (
    <Canvas
      shadows="variance"
      dpr={[1, 2]}
      gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1 }}
      camera={{ position: [0.9, 2.3, 9], fov: 30 }}
    >
      <color attach="background" args={['#ffffff']} />
      <Studio />
      <Controls />

      {/* Key light from the right throws the shadow to the left, as in the photo. */}
      <directionalLight
        position={[6, 7, 3]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-radius={12}
        shadow-blurSamples={20}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-5, 3, 6]} intensity={0.6} />
      <ambientLight intensity={0.25} />

      <Mug />

      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <shadowMaterial opacity={0.16} />
      </mesh>
    </Canvas>
  )
}
