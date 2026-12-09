
import {
  Component,
  useEffect,
  useMemo,
  useState,
  useRef,
} from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import seasonalThemeManager from '../../features/seasonal/services/seasonalThemeManager'

function isWebGLAvailable() {
  if (typeof window === 'undefined') return false

  try {
    const canvas = document.createElement('canvas')

    const context =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl')

    if (!context) return false

    const loseContext = context.getExtension('WEBGL_lose_context')
    loseContext?.loseContext()

    return true
  } catch {
    return false
  }
}

class SeasonalEffectsErrorBoundary extends Component {
  constructor(props) {
    super(props)

    this.state = {
      hasError: false,
    }
  }

  static getDerivedStateFromError() {
    return {
      hasError: true,
    }
  }

  componentDidCatch(error) {
    console.warn(
      '[Seasonal Effects] 3D effects unavailable:',
      error?.message || error
    )
  }

  render() {
    if (this.state.hasError) return null

    return this.props.children
  }
}

function createHeartGeometry() {
  const shape = new THREE.Shape()

  shape.moveTo(0, 0.3)
  shape.bezierCurveTo(-0.8, 1, -1.2, 0.1, 0, -0.8)
  shape.bezierCurveTo(1.2, 0.1, 0.8, 1, 0, 0.3)

  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.25,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.08,
    bevelThickness: 0.08,
  })
}

function createBatGeometry() {
  const shape = new THREE.Shape()

  shape.moveTo(-1, 0)
  shape.lineTo(-0.55, 0.35)
  shape.lineTo(-0.35, 0.05)
  shape.lineTo(0, 0.25)
  shape.lineTo(0.35, 0.05)
  shape.lineTo(0.55, 0.35)
  shape.lineTo(1, 0)
  shape.lineTo(0.55, -0.25)
  shape.lineTo(0, -0.1)
  shape.lineTo(-0.55, -0.25)
  shape.closePath()

  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 2,
  })
}

function SeasonalObject({
  item,
  themeId,
  index,
  heartGeometry,
  batGeometry,
}) {
  const group = useRef()

  useFrame((state, delta) => {
    if (!group.current) return

    const speed = item.speed
    const elapsed = state.clock.elapsedTime

    group.current.rotation.x += delta * speed * 0.35
    group.current.rotation.y += delta * speed * 0.65
    group.current.rotation.z += delta * speed * 0.2

    group.current.position.y =
      item.y + Math.sin(elapsed * speed + index) * 0.35

    group.current.position.x =
      item.x + Math.sin(elapsed * 0.25 + index) * 0.2
  })

  const common = {
    castShadow: false,
    receiveShadow: false,
  }

  return (
    <group
      ref={group}
      position={[item.x, item.y, item.z]}
      scale={item.scale}
    >
      {themeId === 'halloween' &&
        (item.kind === 'bat' ? (
          <mesh geometry={batGeometry} {...common}>
            <meshStandardMaterial
              color="#171020"
              roughness={0.4}
              metalness={0.25}
            />
          </mesh>
        ) : (
          <group>
            <mesh {...common}>
              <sphereGeometry args={[0.65, 24, 24]} />
              <meshStandardMaterial
                color="#f97316"
                roughness={0.55}
              />
            </mesh>

            <mesh position={[0, 0.67, 0]}>
              <cylinderGeometry
                args={[0.09, 0.13, 0.25, 8]}
              />
              <meshStandardMaterial color="#315b25" />
            </mesh>

            <mesh position={[0, 0, 0.58]}>
              <coneGeometry args={[0.13, 0.2, 3]} />
              <meshStandardMaterial color="#171020" />
            </mesh>
          </group>
        ))}

      {themeId === 'christmas' &&
        (item.kind === 'tree' ? (
          <group>
            <mesh position={[0, 0.35, 0]}>
              <coneGeometry args={[0.65, 1.1, 8]} />
              <meshStandardMaterial
                color="#087443"
                roughness={0.7}
              />
            </mesh>

            <mesh position={[0, -0.35, 0]}>
              <cylinderGeometry
                args={[0.12, 0.18, 0.45, 8]}
              />
              <meshStandardMaterial color="#784421" />
            </mesh>

            <mesh position={[0, 0.95, 0]}>
              <octahedronGeometry args={[0.2]} />
              <meshStandardMaterial
                color="#fbbf24"
                metalness={0.8}
                roughness={0.2}
              />
            </mesh>
          </group>
        ) : (
          <mesh {...common}>
            <icosahedronGeometry args={[0.38, 1]} />
            <meshStandardMaterial
              color="#e0f2fe"
              metalness={0.3}
              roughness={0.2}
            />
          </mesh>
        ))}

      {themeId === 'valentines' && (
        <mesh geometry={heartGeometry} {...common}>
          <meshStandardMaterial
            color={index % 2 === 0 ? '#ec4899' : '#fb7185'}
            metalness={0.35}
            roughness={0.25}
          />
        </mesh>
      )}

      {themeId === 'newYear' && (
        <mesh {...common}>
          <dodecahedronGeometry args={[0.48, 0]} />
          <meshStandardMaterial
            color="#fbbf24"
            metalness={0.85}
            roughness={0.15}
            emissive="#92400e"
            emissiveIntensity={0.3}
          />
        </mesh>
      )}

      {themeId === 'independenceDayNG' && (
        <mesh {...common}>
          <octahedronGeometry args={[0.48, 0]} />
          <meshStandardMaterial
            color={index % 2 === 0 ? '#16a34a' : '#facc15'}
            metalness={0.65}
            roughness={0.2}
          />
        </mesh>
      )}

      {![
        'halloween',
        'christmas',
        'valentines',
        'newYear',
        'independenceDayNG',
      ].includes(themeId) && (
        <mesh {...common}>
          <icosahedronGeometry args={[0.3, 1]} />
          <meshStandardMaterial
            color={item.color}
            metalness={0.7}
            roughness={0.2}
            emissive={item.color}
            emissiveIntensity={0.2}
          />
        </mesh>
      )}
    </group>
  )
}

function SeasonalScene({ theme }) {
  const themeId = theme?.id || 'default'

  const heartGeometry = useMemo(
    () => createHeartGeometry(),
    []
  )

  const batGeometry = useMemo(
    () => createBatGeometry(),
    []
  )

  const items = useMemo(() => {
    const count = themeId === 'default' ? 12 : 20

    return Array.from({ length: count }, (_, index) => {
      let kind = 'particle'

      if (themeId === 'halloween') {
        kind = index % 3 === 0 ? 'bat' : 'pumpkin'
      }

      if (themeId === 'christmas') {
        kind = index % 3 === 0 ? 'tree' : 'snow'
      }

      return {
        kind,
        x: (Math.random() - 0.5) * 15,
        y: (Math.random() - 0.5) * 9,
        z: -1 - Math.random() * 5,
        scale: 0.25 + Math.random() * 0.3,
        speed: 0.3 + Math.random() * 0.8,
        color: theme?.colors?.primary || '#ff8a00',
      }
    })
  }, [themeId, theme?.colors?.primary])

  useEffect(() => {
    return () => {
      heartGeometry.dispose()
      batGeometry.dispose()
    }
  }, [heartGeometry, batGeometry])

  return (
    <>
      <ambientLight intensity={1.1} />

      <directionalLight
        position={[5, 8, 5]}
        intensity={1.5}
      />

      <pointLight
        position={[-5, 3, 4]}
        intensity={1}
        color={theme?.colors?.primary || '#ff8a00'}
      />

      {items.map((item, index) => (
        <SeasonalObject
          key={`${themeId}-${index}`}
          item={item}
          themeId={themeId}
          index={index}
          heartGeometry={heartGeometry}
          batGeometry={batGeometry}
        />
      ))}
    </>
  )
}

export default function SeasonalEffects() {
  const [theme, setTheme] = useState(() => {
    try {
      return seasonalThemeManager.getCurrentTheme()
    } catch {
      return null
    }
  })

  const [reducedMotion, setReducedMotion] = useState(false)
  const [webglAvailable, setWebglAvailable] = useState(false)

  useEffect(() => {
    let mounted = true

    setWebglAvailable(isWebGLAvailable())

    const media = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    )

    const handleMotionChange = (event) => {
      if (mounted) {
        setReducedMotion(event.matches)
      }
    }

    if (media) {
      setReducedMotion(media.matches)

      if (media.addEventListener) {
        media.addEventListener('change', handleMotionChange)
      } else {
        media.addListener?.(handleMotionChange)
      }
    }

    let unsubscribe

    try {
      unsubscribe = seasonalThemeManager.subscribe((detail) => {
        if (!mounted) return

        try {
          setTheme(
            detail?.theme ||
            seasonalThemeManager.getCurrentTheme() ||
            null
          )
        } catch {
          setTheme(null)
        }
      })
    } catch (error) {
      console.warn(
        '[Seasonal Effects] Theme subscription failed:',
        error
      )
    }

    return () => {
      mounted = false

      if (media?.removeEventListener) {
        media.removeEventListener('change', handleMotionChange)
      } else {
        media?.removeListener?.(handleMotionChange)
      }

      if (typeof unsubscribe === 'function') {
        unsubscribe()
      }
    }
  }, [])

  if (!theme || reducedMotion || !webglAvailable) {
    return null
  }

  return (
    <SeasonalEffectsErrorBoundary>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[5] overflow-hidden"
      >
        <Canvas
          camera={{ position: [0, 0, 11], fov: 50 }}
          dpr={[1, 1.25]}
          gl={{
            alpha: true,
            antialias: false,
            powerPreference: 'low-power',
            failIfMajorPerformanceCaveat: true,
          }}
          onCreated={({ gl }) => {
            gl.setClearColor(0x000000, 0)
          }}
        >
          <SeasonalScene theme={theme} />
        </Canvas>
      </div>
    </SeasonalEffectsErrorBoundary>
  )
}
