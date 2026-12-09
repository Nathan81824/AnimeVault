
import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, Text } from '@react-three/drei'

function ClockHand({ length, width, color, getAngle, z = 0.2 }) {
  const handRef = useRef()

  useFrame(() => {
    if (!handRef.current) return

    handRef.current.rotation.z = -getAngle()
  })

  return (
    <group ref={handRef} position={[0, 0, z]}>
      <mesh position={[0, length / 2, 0]}>
        <boxGeometry args={[width, length, 0.055]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.35}
          metalness={0.65}
          roughness={0.25}
        />
      </mesh>
    </group>
  )
}

function ClockFace() {
  const getTime = () => new Date()

  const getSecondAngle = () => {
    const now = getTime()
    return (now.getSeconds() + now.getMilliseconds() / 1000) * Math.PI / 30
  }

  const getMinuteAngle = () => {
    const now = getTime()
    return (now.getMinutes() + now.getSeconds() / 60) * Math.PI / 30
  }

  const getHourAngle = () => {
    const now = getTime()
    return (
      (now.getHours() % 12) +
      now.getMinutes() / 60
    ) * Math.PI / 6
  }

  return (
    <Float speed={1.2} rotationIntensity={0.035} floatIntensity={0.12}>
      <group>
        <mesh position={[0, 0, -0.12]}>
          <circleGeometry args={[2.05, 96]} />
          <meshStandardMaterial
            color="#100b08"
            metalness={0.85}
            roughness={0.3}
          />
        </mesh>

        <mesh position={[0, 0, -0.06]}>
          <torusGeometry args={[2.02, 0.075, 16, 100]} />
          <meshStandardMaterial
            color="#ff7a18"
            emissive="#ff5a00"
            emissiveIntensity={1.5}
            metalness={0.7}
            roughness={0.2}
          />
        </mesh>

        <mesh position={[0, 0, -0.035]}>
          <torusGeometry args={[1.88, 0.012, 8, 100]} />
          <meshStandardMaterial
            color="#ffad42"
            emissive="#ff7a18"
            emissiveIntensity={0.8}
          />
        </mesh>

        {Array.from({ length: 60 }, (_, index) => {
          const angle = (index * Math.PI) / 30
          const major = index % 5 === 0
          const radius = 1.76

          return (
            <mesh
              key={index}
              position={[
                Math.sin(angle) * radius,
                Math.cos(angle) * radius,
                0.015,
              ]}
              rotation={[0, 0, -angle]}
            >
              <boxGeometry
                args={[
                  major ? 0.045 : 0.018,
                  major ? 0.17 : 0.065,
                  0.025,
                ]}
              />
              <meshStandardMaterial
                color={major ? '#ff9b35' : '#9b5728'}
                emissive={major ? '#ff6a00' : '#6b3518'}
                emissiveIntensity={major ? 0.7 : 0.2}
              />
            </mesh>
          )
        })}

        {Array.from({ length: 12 }, (_, index) => {
          const number = index === 0 ? 12 : index
          const angle = (index * Math.PI) / 6
          const radius = 1.43

          return (
            <Text
              key={number}
              position={[
                Math.sin(angle) * radius,
                Math.cos(angle) * radius,
                0.06,
              ]}
              fontSize={0.23}
              color="#ffae55"
              anchorX="center"
              anchorY="middle"
              outlineWidth={0.008}
              outlineColor="#7c310b"
            >
              {String(number)}
            </Text>
          )
        })}

        <ClockHand
          length={0.95}
          width={0.09}
          color="#fff0d7"
          getAngle={getHourAngle}
          z={0.13}
        />

        <ClockHand
          length={1.3}
          width={0.055}
          color="#ff9b35"
          getAngle={getMinuteAngle}
          z={0.19}
        />

        <ClockHand
          length={1.52}
          width={0.018}
          color="#ff4d00"
          getAngle={getSecondAngle}
          z={0.25}
        />

        <mesh position={[0, 0, 0.31]}>
          <sphereGeometry args={[0.09, 24, 24]} />
          <meshStandardMaterial
            color="#ff9b35"
            emissive="#ff5a00"
            emissiveIntensity={1.8}
            metalness={0.8}
            roughness={0.2}
          />
        </mesh>

        <mesh position={[0, 0, 0.27]}>
          <torusGeometry args={[0.12, 0.018, 10, 32]} />
          <meshStandardMaterial
            color="#ffcf8a"
            emissive="#ff7a18"
            emissiveIntensity={1}
          />
        </mesh>
      </group>
    </Float>
  )
}

export default function Clock3D({ className = '' }) {
  return (
    <div
      className={`relative w-full aspect-square max-w-[520px] mx-auto ${className}`}
    >
      <div className="absolute inset-[12%] rounded-full bg-orange-500/10 blur-3xl pointer-events-none" />

      <Canvas
        camera={{ position: [0, 0, 6], fov: 42 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={1.2} />

        <pointLight
          position={[0, 0, 4]}
          intensity={35}
          color="#ff7a18"
          distance={8}
        />

        <pointLight
          position={[-3, 2, 2]}
          intensity={12}
          color="#ffb15c"
          distance={7}
        />

        <ClockFace />
      </Canvas>
    </div>
  )
}
