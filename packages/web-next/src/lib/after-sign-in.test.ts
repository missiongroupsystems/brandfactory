import { beforeEach, describe, expect, it } from 'vitest'

import { isOwnPath, rememberAfterSignIn, takeAfterSignIn } from './after-sign-in'

describe('after sign-in', () => {
  beforeEach(() => sessionStorage.clear())

  it('returns a signed-out person to the post they opened, once', () => {
    rememberAfterSignIn('/post/margherita?brand=casa-vostra')
    expect(takeAfterSignIn()).toBe('/post/margherita?brand=casa-vostra')
    expect(takeAfterSignIn()).toBe('/')
  })

  it('keeps nothing for the home page or sign-in itself', () => {
    rememberAfterSignIn('/')
    rememberAfterSignIn('/sign-in')
    expect(takeAfterSignIn()).toBe('/')
  })

  it('never leaves the site', () => {
    for (const p of [
      '//evil.example',
      '/\\evil.example',
      'https://evil.example',
      'javascript:alert(1)',
      '/a\nb',
    ])
      expect(isOwnPath(p)).toBe(false)
    sessionStorage.setItem('bb-after-sign-in', '//evil.example/x')
    expect(takeAfterSignIn()).toBe('/')
  })
})
