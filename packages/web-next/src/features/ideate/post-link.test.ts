import { describe, expect, it } from 'vitest'

import { readPostLink } from './post-link'

describe('a pasted link', () => {
  it('reads a post on Instagram or TikTok, with the account the address names', () => {
    expect(readPostLink('https://www.instagram.com/firebird.sg/p/DQx1abcDEF2/')).toEqual({
      link: 'https://www.instagram.com/firebird.sg/p/DQx1abcDEF2/',
      platform: 'ig',
      account: '@firebird.sg',
      format: 'reel',
    })
    expect(readPostLink('instagram.com/reel/DQx1abcDEF2/')).toMatchObject({
      link: 'https://instagram.com/reel/DQx1abcDEF2/',
      account: 'Instagram',
    })
    expect(readPostLink('https://www.tiktok.com/@suetomi/video/7400000000000000000')).toEqual({
      link: 'https://www.tiktok.com/@suetomi/video/7400000000000000000',
      platform: 'tt',
      account: '@suetomi',
      format: 'reel',
    })
    expect(readPostLink('https://vm.tiktok.com/ZSabc123/')).toMatchObject({
      platform: 'tt',
      account: 'TikTok',
    })
  })

  it('refuses a link with a user name, a password or a port, as the core does', () => {
    expect(readPostLink('https://me@www.instagram.com/p/DQx1abcDEF2/')).toBeNull()
    expect(readPostLink('https://me:secret@www.instagram.com/p/DQx1abcDEF2/')).toBeNull()
    expect(readPostLink('https://www.instagram.com:8443/p/DQx1abcDEF2/')).toBeNull()
    expect(readPostLink('https://www.tiktok.com:444/@suetomi/video/1')).toBeNull()
  })

  it('refuses a page that is not a post: a profile, the login, explore, highlights', () => {
    for (const raw of [
      'https://www.instagram.com/firebird/',
      'https://www.instagram.com/accounts/login/',
      'https://www.instagram.com/explore/tags/food/',
      'https://www.instagram.com/stories/highlights/1790000/',
      'https://www.instagram.com/highlights/1790000/',
      'https://www.tiktok.com/@suetomi',
      'https://instagr.am/p/DQx1abcDEF2/',
    ]) {
      expect(readPostLink(raw), raw).toBeNull()
    }
  })

  it('names the account only when the address holds a real one, decoded', () => {
    expect(readPostLink('https://www.instagram.com/stories/firebird.sg/3456/')).toMatchObject({
      account: '@firebird.sg',
      format: 'story',
    })
    expect(readPostLink('https://www.instagram.com/%E0%A4%A/p/DQx1abcDEF2/')).toMatchObject({
      account: 'Instagram',
    })
    expect(readPostLink('https://www.tiktok.com/%40sue.tomi/video/1')).toMatchObject({
      account: '@sue.tomi',
    })
  })

  it('drops the share trackers from the link it keeps', () => {
    expect(
      readPostLink(
        'https://www.instagram.com/p/DQx1abcDEF2/?igsh=abc&utm_source=ig_web_copy_link&img_index=2',
      )?.link,
    ).toBe('https://www.instagram.com/p/DQx1abcDEF2/?img_index=2')
    expect(
      readPostLink(
        'https://www.tiktok.com/@suetomi/video/1?is_from_webapp=1&sender_device=pc&_t=x&_r=1',
      )?.link,
    ).toBe('https://www.tiktok.com/@suetomi/video/1')
  })
})
