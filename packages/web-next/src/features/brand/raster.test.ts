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

  it('sets the root size to the canvas size, the viewBox kept as it is', () => {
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

  it('gives an SVG with only a width and a height its size as its viewBox, so it scales', () => {
    expect(sizedSvg('<svg width="300" height="100px"><g/></svg>', 1024, 341)).toBe(
      '<svg width="1024" height="341" viewBox="0 0 300 100"><g/></svg>',
    )
    // A size in another unit says nothing in px: no viewBox is made up.
    expect(sizedSvg('<svg width="3cm" height="1cm">', 1024, 341)).toBe(
      '<svg width="1024" height="341">',
    )
  })

  it('reads a root tag whose value holds a ">", and never a prefixed <svg:svg>', () => {
    const svg = '<svg aria-label="a>b" width="10" height="5" viewBox="0 0 10 5"><g/></svg>'
    expect(svgShape(svg)).toBe(2)
    expect(sizedSvg(svg, 1024, 512)).toBe(
      '<svg width="1024" height="512" aria-label="a>b" viewBox="0 0 10 5"><g/></svg>',
    )
    const prefixed = '<svg:svg xmlns:svg="http://www.w3.org/2000/svg" width="300" height="100"/>'
    expect(svgShape(prefixed)).toBeNull()
    expect(sizedSvg(prefixed, 1024, 1024)).toBe(prefixed)
  })

  it('keeps any other image as it is', async () => {
    const png = new File(['x'], 'mark.png', { type: 'image/png' })
    expect(await storable(png)).toBe(png)
  })
})
