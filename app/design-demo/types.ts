/** Visual fixtures only. Deliberately unrelated to commercial product models. */
export interface DesignDemoMedia {
  src: string
  smallSrc: string
  alt: string
  width: number
  height: number
}

export interface DesignDemoItem {
  kind: 'design-demo'
  label: string
  category: string
  image: DesignDemoMedia
  tone: 'cream' | 'rose' | 'sky'
}

export interface DesignDemoContent {
  banner: DesignDemoMedia
  items: readonly DesignDemoItem[]
}
