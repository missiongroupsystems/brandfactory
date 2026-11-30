import { describe, expect, it } from 'vitest'

import { storable, svgShape } from './raster'

describe('an SVG logo kept as a PNG', () => {
  it('reads the shape from the <svg> tag: its viewBox, else its size, never an inner symbol', () => {
    expect(svgShape('<svg viewBox="0 0 300 100"><symbol viewBox="0 0 10 10"/></svg>')).toBe(3)
    expect(svgShape('<svg width="64" height="128"></svg>')).toBe(0.5)
    expect(svgShape('<svg><symbol viewBox="0 0 300 100"/></svg>')).toBeNull()
    expect(svgShape('not an svg')).toBeNull()
  })

  it('keeps any other image as it is', async () => {
    const png = new File(['x'], 'mark.png', { type: 'image/png' })
    expect(await storable(png)).toBe(png)
  })
})
