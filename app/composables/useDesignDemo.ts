import { isDesignDemoEnabled } from '~/utils/design-demo'
import type { DesignDemoContent } from '~/design-demo/types'

export async function useDesignDemo(): Promise<{ enabled: boolean; content: DesignDemoContent | null }> {
  // Compile-time boundary: fixtures and image imports are removed from production.
  if (!import.meta.dev) return { enabled: false, content: null }

  const config = useRuntimeConfig()
  if (!isDesignDemoEnabled(config.public.enableDesignDemo, import.meta.dev)) {
    return { enabled: false, content: null }
  }

  const { designDemo } = await import('~/design-demo/content')
  return { enabled: true, content: designDemo }
}
