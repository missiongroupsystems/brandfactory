import { afterEach, describe, expect, it, vi } from 'vitest'

import { rasterSize, sizedSvg, storable, svgShape } from './raster'

describe('the shape of an SVG logo', () => {
  it('reads the root: its viewBox, else its size, never an inner element', () => {
    expect(svgShape('<svg viewBox="0 0 300 100"><symbol viewBox="0 0 10 10"/></svg>')).toBe(3)
    expect(svgShape('<svg width="64" height="128"></svg>')).toBe(0.5)
    expect(svgShape('<svg><symbol viewBox="0 0 300 100"/></svg>')).toBeNull()
    expect(svgShape('not an svg')).toBeNull()
  })

  it('reads whole attribute names, and never one inside another value', () => {
    expect(svgShape('<svg stroke-width="5" width="300" height="100">')).toBe(3)
    expect(svgShape('<svg data-width="10" data-height="90" width="200" height="100">')).toBe(2)
    expect(svgShape(`<svg aria-label="a width='5' b" width="300" height="100">`)).toBe(3)
  })

  it('skips a prolog and comments, reads past a ">" in a value, and takes no prefixed root', () => {
    const prolog = '<?xml version="1.0"?>\n<!DOCTYPE svg>\n<!-- <svg viewBox="0 0 10 10"> -->\n'
    expect(svgShape(`${prolog}<svg viewBox="0 0 400 100"></svg>`)).toBe(4)
    expect(svgShape('<svg aria-label="a>b" width="10" height="5"><g/></svg>')).toBe(2)
    expect(
      svgShape('<svg:svg width="300" height="100"><svg viewBox="0 0 10 10"/></svg:svg>'),
    ).toBeNull()
  })

  it('turns absolute units into px, and has no shape for a size in %', () => {
    expect(svgShape('<svg width="3cm" height="1cm">')).toBeCloseTo(3)
    expect(svgShape('<svg width="1in" height="48pt">')).toBeCloseTo(1.5)
    expect(svgShape('<svg width="100%" height="100%">')).toBeNull()
  })

  it('gives an extreme shape a side of at least one pixel', () => {
    expect(rasterSize(100000)).toEqual({ width: 1024, height: 1 })
    expect(rasterSize(1 / 100000)).toEqual({ width: 1, height: 1024 })
    expect(rasterSize(svgShape('<svg viewBox="0 0 100000 1">')!)).toEqual({
      width: 1024,
      height: 1,
    })
  })
})

describe('the SVG sized for its canvas', () => {
  it('sets the root size to the canvas size, the viewBox and other attributes kept', () => {
    const svg = '<!-- <svg> --><svg width="100" height="100" viewBox="0 0 300 100"><g/></svg>'
    expect(sizedSvg(svg, 1024, 341)).toBe(
      '<!-- <svg> --><svg width="1024" height="341" viewBox="0 0 300 100"><g/></svg>',
    )
    expect(sizedSvg('<svg stroke-width="2" viewBox="0 0 1 1"/>', 8, 8)).toBe(
      '<svg width="8" height="8" stroke-width="2" viewBox="0 0 1 1"/>',
    )
  })

  it('gives an SVG with only a size in px or another absolute unit that size as its viewBox', () => {
    expect(sizedSvg('<svg width="300" height="100px"><g/></svg>', 1024, 341)).toBe(
      '<svg width="1024" height="341" viewBox="0 0 300 100"><g/></svg>',
    )
    expect(sizedSvg('<svg width="1in" height="0.5in">', 1024, 512)).toBe(
      '<svg width="1024" height="512" viewBox="0 0 96 48">',
    )
  })

  it('puts a size on a root that has none, and keeps a value with a ">" or a quote whole', () => {
    expect(sizedSvg('<svg><g/></svg>', 1024, 1024)).toBe(
      '<svg width="1024" height="1024"><g/></svg>',
    )
    expect(sizedSvg(`<svg aria-label='a>"b"' width="10" height="5">`, 1024, 512)).toBe(
      '<svg width="1024" height="512" viewBox="0 0 10 5" aria-label="a>&quot;b&quot;">',
    )
  })

  it('reads viewBox by its exact name, and never writes it twice', () => {
    expect(svgShape('<svg viewbox="0 0 300 100" width="100" height="100">')).toBe(1)
    expect(sizedSvg('<svg viewBox="" width="300" height="100">', 1024, 341)).toBe(
      '<svg width="1024" height="341" viewBox="0 0 300 100">',
    )
  })

  it('leaves a file with no <svg> root as it is', () => {
    const prefixed = '<svg:svg xmlns:svg="http://www.w3.org/2000/svg" width="300" height="100"/>'
    expect(sizedSvg(prefixed, 1024, 1024)).toBe(prefixed)
  })
})

describe('storing an SVG logo', () => {
  // jsdom has no object URLs: the tests put stand-ins in and take them out again.
  const { createObjectURL, revokeObjectURL } = URL
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    URL.createObjectURL = createObjectURL
    URL.revokeObjectURL = revokeObjectURL
  })

  /** A browser whose image has this natural size; answers what was drawn, and on what canvas. */
  function browser(natural: [number, number]) {
    const seen = { text: Promise.resolve(''), canvas: [0, 0] as number[] }
    vi.stubGlobal(
      'Image',
      class {
        naturalWidth = natural[0]
        naturalHeight = natural[1]
        decoding = ''
        src = ''
        decode = async () => undefined
      },
    )
    URL.createObjectURL = (b: Blob) => {
      seen.text = b.text()
      return 'blob:x'
    }
    URL.revokeObjectURL = () => undefined
    const make = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag !== 'canvas') return make(tag)
      const c = {
        width: 0,
        height: 0,
        getContext: () => ({ drawImage: () => undefined }),
        toBlob: (done: (b: Blob) => void) => {
          seen.canvas = [c.width, c.height]
          done(new Blob(['png'], { type: 'image/png' }))
        },
      }
      return c as unknown as HTMLElement
    })
    return seen
  }

  it('draws a readable SVG at its own shape, sized on its root', async () => {
    const seen = browser([300, 150])
    const out = await storable(
      new File(['<svg width="3cm" height="1cm"><g/></svg>'], 'mark.svg', {
        type: 'image/svg+xml',
      }),
    )
    expect(out.name).toBe('mark.png')
    expect(out.type).toBe('image/png')
    expect(seen.canvas).toEqual([1024, 341])
    expect(await seen.text).toMatch(/^<svg width="1024" height="341" viewBox="0 0 113\.3/)
  })

  it('draws a file with no <svg> root in the shape the browser gives it', async () => {
    const seen = browser([400, 100])
    const svg = '<svg:svg xmlns:svg="http://www.w3.org/2000/svg" width="4" height="1"/>'
    await storable(new File([svg], 'odd.svg', { type: 'image/svg+xml' }))
    expect(seen.canvas).toEqual([1024, 256])
    expect(await seen.text).toBe(svg)
  })

  it('draws an SVG with no shape it can read (% or no size) as the browser sizes it', async () => {
    // Chromium, Firefox and WebKit each give such an SVG 300 x 150.
    for (const svg of [
      '<svg width="100%" height="100%"><path d="M0 0h100v40H0z"/></svg>',
      '<svg><path d="M0 0h100v40H0z"/></svg>',
    ]) {
      const seen = browser([300, 150])
      await storable(new File([svg], 'odd.svg', { type: 'image/svg+xml' }))
      expect(seen.canvas).toEqual([1024, 512])
      expect(await seen.text).toBe(svg)
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    }
  })

  it('keeps any other image as it is', async () => {
    const png = new File(['x'], 'mark.png', { type: 'image/png' })
    expect(await storable(png)).toBe(png)
  })
})
