
import { Component } from 'react'

export default class WebGLErrorBoundary extends Component {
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
    console.error('[WebGL] 3D scene failed:', error)
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? (
        <div className="flex h-full min-h-[200px] items-center justify-center rounded-2xl bg-zinc-900 text-zinc-400">
          3D effects are unavailable on this device.
        </div>
      )
    }

    return this.props.children
  }
}