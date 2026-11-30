import { describe, expect, it } from 'vitest'

import { rasterSize, sizedSvg, storable, svgShape } from './raster'

describe('an SVG logo kept as a PNG', () => {
  it('reads the shape from the <svg> tag: its viewBox, else its size, never an inner symbol', () => {
    expect(svgShape('<svg viewBox="0 0 300 100"><symbol viewBox="0 0 10 10"/></svg>')).toBe(3)
    expect(svgShape('<svg width="64" height="128"></svg>')).toBe(0.5)
    expect(svgShape('<svg><symbol viewBox="0 0 300 100"/></svg>')).toBeNull()
    expect(svgShape('not an svg')).toBeNull()
  })

  it('never takes stroke-width or data-width for the width', () => {
    expect(svgShape('<svg stroke-width="5" width="300" height="100">')).toBe(3)
    expect(svgShape('<svg data-width="10" data-height="90" width="200" height="100">')).toBe(2)
  })

  it('skips an <svg> inside a comment before the root', () => {
    expect(svgShape('<!-- <svg viewBox="0 0 10 10"> --><svg viewBox="0 0 400 100"></svg>')).toBe(4)
  })

  it('gives an extreme shape a side of at least one pixel', () => {
    expect(rasterSize(100000)).toEqual({ width: 1024, height: 1 })
    expect(rasterSize(1 / 100000)).toEqual({ width: 1, height: 1024 })
    expect(rasterSize(svgShape('<svg viewBox="0 0 100000 1">')!)).toEqual({
      width: 1024,
      height: 1,
    })
  })

  it('draws at the canvas size, so a size that differs from the viewBox never squashes it', () => {
    const svg = '<!-- <svg> --><svg width="100" height="100" viewBox="0 0 300 100"><g/></svg>'
    const { width, height } = rasterSize(svgShape(svg)!)
    expect([width, height]).toEqual([1024, 341])
    const sized = sizedSvg(svg, width, height)
    expect(sized).toBe(
      '<!-- <svg> --><svg width="1024" height="341" viewBox="0 0 300 100"><g/></svg>',
    )
    expect(svgShape(sized)).toBe(3)
    // An SVG with no size gets one; its stroke-width stays.
    expect(sizedSvg('<svg stroke-width="2" viewBox="0 0 1 1">', 8, 8)).toBe(
      '<svg width="8" height="8" stroke-width="2" viewBox="0 0 1 1">',
    )
  })

  it('keeps any other image as it is', async () => {
    const png = new File(['x'], 'mark.png', { type: 'image/png' })
    expect(await storable(png)).toBe(png)
  })
})
