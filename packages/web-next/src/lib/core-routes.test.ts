import { describe, expect, it } from 'vitest'
import { coreCall, guestCall, isAccountRoute } from './core-routes'

describe('the routes on the core', () => {
  it('turns each ported route into its move, with the path and the body as the input', () => {
    expect(coreCall('GET', '/me', undefined)).toEqual({ op: 'account.me', input: {} })
    expect(
      coreCall('POST', '/brands', { org: 'demo', name: 'Lucali', handle: '@lucali', linked: [] }),
    ).toEqual({
      op: 'brand.create',
      input: { org: 'demo', name: 'Lucali', handle: '@lucali', linked: [] },
    })
    expect(coreCall('GET', '/brands/casa-vostra/state', undefined)).toEqual({
      op: 'brand.state',
      input: { brand: 'casa-vostra' },
    })
    expect(coreCall('POST', '/brands/casa/posts/p1/move', { day: '2026-10-10' })).toEqual({
      op: 'post.move',
      input: { brand: 'casa', id: 'p1', day: '2026-10-10' },
    })
    expect(coreCall('DELETE', '/brands/casa/posts/p1', undefined)).toEqual({
      op: 'post.unplan',
      input: { brand: 'casa', id: 'p1' },
    })
    expect(coreCall('POST', '/brands/casa/posts/p1/send', { when: 'slot' })?.op).toBe(
      'post.schedule',
    )
  })

  it('sends a creator’s tag routes to their moves, the tag decoded from the path', () => {
    expect(coreCall('POST', '/roster/p1/tags', { tag: 'wine', id: 'other' })).toEqual({
      op: 'influencer.tag_add',
      input: { tag: 'wine', id: 'p1' },
    })
    expect(coreCall('DELETE', '/roster/p1/tags/fine%20dining', undefined)).toEqual({
      op: 'influencer.tag_drop',
      input: { id: 'p1', tag: 'fine dining' },
    })
  })

  it('sends a creator’s brand routes to the link moves, the ids from the path', () => {
    expect(coreCall('POST', '/roster/p1/brands', { brand: 'casa', id: 'other' })).toEqual({
      op: 'influencer.brand_link',
      input: { brand: 'casa', id: 'p1' },
    })
    expect(coreCall('DELETE', '/roster/p1/brands/casa-vostra', undefined)).toEqual({
      op: 'influencer.brand_unlink',
      input: { id: 'p1', brand: 'casa-vostra' },
    })
  })

  it('sends the logo routes and the brand’s line to their moves, the ids from the path', () => {
    expect(
      coreCall('POST', '/brands/casa/kit/logos', { id: 'l1', src: '/x.png', name: 'x.png' }),
    ).toEqual({
      op: 'kit.logo_add',
      input: { brand: 'casa', id: 'l1', src: '/x.png', name: 'x.png' },
    })
    expect(coreCall('PUT', '/brands/casa/kit/logos/l1/main', { brand: 'temper' })).toEqual({
      op: 'kit.logo_main',
      input: { brand: 'casa', id: 'l1' },
    })
    expect(coreCall('DELETE', '/brands/casa/kit/logos/l1', undefined)).toEqual({
      op: 'kit.logo_drop',
      input: { brand: 'casa', id: 'l1' },
    })
    expect(coreCall('PUT', '/brands/casa/line', { line: 'Pasta by hand', brand: 'x' })).toEqual({
      op: 'brand.line',
      input: { brand: 'casa', line: 'Pasta by hand' },
    })
  })

  it('sends the idea routes to their moves', () => {
    expect(coreCall('POST', '/brands/casa/ideas/i1/plan', { postId: 'p1' })).toEqual({
      op: 'idea.plan',
      input: { brand: 'casa', id: 'i1', postId: 'p1' },
    })
    expect(coreCall('POST', '/brands/casa/ideas/i1/calendar', { why: 'x' })?.op).toBe(
      'idea.to_calendar',
    )
    expect(coreCall('DELETE', '/brands/casa/ideas/i1', undefined)?.op).toBe('idea.drop')
  })

  it('keeps the path’s ids over the body’s', () => {
    expect(coreCall('PATCH', '/brands/casa/ideas/i1', { brand: 'temper', id: 'x' })?.input).toEqual(
      { brand: 'casa', id: 'i1' },
    )
  })

  it('sends the shoot routes to their moves, a leave from the query and an invite', () => {
    expect(coreCall('DELETE', '/brands/casa/shoots/s1/ideas/i1?leave=1', undefined)).toEqual({
      op: 'shoot.remove_idea',
      input: { brand: 'casa', id: 's1', ideaId: 'i1', leave: true },
    })
    expect(coreCall('DELETE', '/brands/casa/shoots/s1/ideas/i1', undefined)?.input).toEqual({
      brand: 'casa',
      id: 's1',
      ideaId: 'i1',
    })
    expect(
      coreCall('POST', '/brands/casa/shoots/s1/crew', { id: 'c1', name: 'Marco', role: 'Chef' }),
    ).toEqual({
      op: 'shoot.add_crew',
      input: { brand: 'casa', id: 's1', crewId: 'c1', name: 'Marco', role: 'Chef' },
    })
    expect(coreCall('POST', '/brands/casa/shoots/on-day', { ideaId: 'i1' })?.op).toBe(
      'shoot.on_day',
    )
    expect(coreCall('POST', '/brands/casa/shoots/s1/invites', undefined)).toEqual({
      op: 'shoot.invite',
      input: { brand: 'casa', id: 's1' },
    })
    expect(
      coreCall('PUT', '/brands/casa/shoots/s1/crew/c1/email', { email: 'marco@example.com' }),
    ).toEqual({
      op: 'shoot.crew_email',
      input: { brand: 'casa', id: 's1', crewId: 'c1', email: 'marco@example.com' },
    })
  })

  it('sends the inbox, kit, connection and moodboard routes to their moves', () => {
    expect(coreCall('POST', '/brands/casa/inbox/clear-noise', undefined)?.op).toBe(
      'inbox.clear_noise',
    )
    expect(coreCall('POST', '/brands/casa/inbox/m1/reply', { text: 'Hi' })?.input).toEqual({
      brand: 'casa',
      id: 'm1',
      text: 'Hi',
    })
    expect(coreCall('PUT', '/brands/casa/kit/files/f1/version', { name: 'a.pdf' })?.op).toBe(
      'kit.file_version',
    )
    expect(coreCall('PUT', '/brands/casa/connections/lark', { status: 'off' })?.input).toEqual({
      brand: 'casa',
      key: 'lark',
      status: 'off',
    })
    expect(coreCall('POST', '/brands/casa/pasted', { id: 'p1' })?.op).toBe('pasted.add')
  })

  it('reads the person’s Inbox read marks, and saves Mark all as read for the brand in the path', () => {
    expect(coreCall('GET', '/inbox/seen', undefined)).toEqual({ op: 'inbox.seen', input: {} })
    expect(coreCall('PUT', '/brands/casa/inbox/seen', { items: ['m:a'], brand: 'other' })).toEqual({
      op: 'inbox.mark_seen',
      input: { items: ['m:a'], brand: 'casa' },
    })
  })

  it('sends a saved location to the brand, and takes one off by its label, comma and all', () => {
    expect(coreCall('POST', '/brands/casa/locations', { label: 'Casa Vostra, JEM' })).toEqual({
      op: 'brand.location_add',
      input: { brand: 'casa', label: 'Casa Vostra, JEM' },
    })
    const label = encodeURIComponent('Casa Vostra, JEM / level 1')
    expect(coreCall('DELETE', `/brands/casa/locations/${label}`, undefined)).toEqual({
      op: 'brand.location_drop',
      input: { brand: 'casa', label: 'Casa Vostra, JEM / level 1' },
    })
  })

  it('sends a collaborator to the brand by platform, and takes one off by platform and handle', () => {
    expect(
      coreCall('POST', '/brands/casa/collaborators', { platform: 'ig', handle: '@chefantonio' }),
    ).toEqual({
      op: 'brand.collaborator_add',
      input: { brand: 'casa', platform: 'ig', handle: '@chefantonio' },
    })
    const page = encodeURIComponent('Eatbook / SG')
    expect(coreCall('DELETE', `/brands/casa/collaborators/fb/${page}`, undefined)).toEqual({
      op: 'brand.collaborator_drop',
      input: { brand: 'casa', platform: 'fb', handle: 'Eatbook / SG' },
    })
  })

  it('sends the share routes to their moves, and a guest page to guest moves with its token', () => {
    expect(coreCall('GET', '/brands/casa/share/idea/i1', undefined)).toEqual({
      op: 'share.link',
      input: { brand: 'casa', kind: 'idea', id: 'i1' },
    })
    expect(coreCall('PUT', '/brands/casa/comments/c1/done', { done: true })?.op).toBe(
      'comment.done',
    )
    expect(guestCall('GET', '/share/tok', undefined)).toEqual({
      op: 'guest.view',
      input: { token: 'tok' },
    })
    expect(
      guestCall('POST', '/share/tok/comments', { name: 'Ana', text: 'Hi', token: 'x' }),
    ).toEqual({
      op: 'guest.comment',
      input: { name: 'Ana', text: 'Hi', token: 'tok' },
    })
  })

  it('sends an upload to the move that makes its record, with the brand from the path', () => {
    expect(
      coreCall('POST', '/brands/casa/media', { id: 'm1', mime: 'image/png', bytes: 3, brand: 'x' }),
    ).toEqual({
      op: 'media.create',
      input: { id: 'm1', mime: 'image/png', bytes: 3, brand: 'casa' },
    })
  })

  it("sends the person's own picture to its two moves", () => {
    expect(coreCall('POST', '/me/avatar', { mime: 'image/jpeg', bytes: 9 })).toEqual({
      op: 'account.avatar_upload',
      input: { mime: 'image/jpeg', bytes: 9 },
    })
    expect(coreCall('PUT', '/me/avatar', { src: null })).toEqual({
      op: 'account.avatar_set',
      input: { src: null },
    })
  })

  it('has no move for a route the app does not call', () => {
    expect(coreCall('GET', '/brands/casa/posts/p1', undefined)).toBeNull()
  })
})

describe('the account routes', () => {
  it('sends Pinterest’s, TikTok’s and Meta’s routes to the server as they are', () => {
    expect(isAccountRoute('POST', '/brands/b1/pinterest/connect')).toBe(true)
    expect(isAccountRoute('POST', '/pinterest/callback')).toBe(true)
    expect(isAccountRoute('POST', '/brands/b1/insights/refresh')).toBe(true)
    expect(isAccountRoute('POST', '/pinterest/connect-all')).toBe(true)
    expect(isAccountRoute('GET', '/brands/b1/pinterest')).toBe(true)
    expect(isAccountRoute('GET', '/brands/b1/pinterest/pins')).toBe(true)
    expect(isAccountRoute('PUT', '/brands/b1/pinterest')).toBe(true)
    expect(isAccountRoute('DELETE', '/brands/b1/pinterest')).toBe(true)
    expect(isAccountRoute('POST', '/brands/b1/tiktok/connect')).toBe(true)
    expect(isAccountRoute('POST', '/tiktok/callback')).toBe(true)
    expect(isAccountRoute('DELETE', '/brands/b1/tiktok')).toBe(true)
    expect(isAccountRoute('GET', '/brands/b1/tiktok/videos')).toBe(true)
    expect(isAccountRoute('PUT', '/brands/b1/make/instagram')).toBe(true)
    expect(isAccountRoute('DELETE', '/brands/b1/make/facebook')).toBe(true)
    expect(isAccountRoute('PUT', '/brands/b1/make/threads')).toBe(false)
    expect(isAccountRoute('POST', '/brands/b1/posts/p1/tiktok')).toBe(true)
    expect(isAccountRoute('GET', '/brands/b1/posts/p1/tiktok')).toBe(true)
    expect(isAccountRoute('POST', '/brands/b1/meta/connect')).toBe(true)
    expect(isAccountRoute('POST', '/meta/callback')).toBe(true)
    expect(isAccountRoute('POST', '/meta/select')).toBe(true)
    expect(isAccountRoute('DELETE', '/brands/b1/meta')).toBe(true)
    expect(isAccountRoute('GET', '/brands/b1/meta/pictures')).toBe(true)
    expect(isAccountRoute('GET', '/meta/select')).toBe(false)
    expect(isAccountRoute('POST', '/brands/b1/inbox/m1/meta-reply')).toBe(true)
    expect(isAccountRoute('POST', '/brands/b1/inbox/m1/meta-hide')).toBe(true)
    expect(isAccountRoute('GET', '/brands/b1/meta/instagram/posts')).toBe(true)
    expect(isAccountRoute('GET', '/brands/b1/meta/threads/posts')).toBe(false)
    expect(isAccountRoute('PUT', '/brands/b1/pinterest/pins')).toBe(false)
    expect(isAccountRoute('PUT', '/brands/b1/tiktok')).toBe(false)
  })

  it('sends the save accounts’ routes to the server as they are', () => {
    expect(isAccountRoute('GET', '/brands/b1/saving')).toBe(true)
    expect(isAccountRoute('GET', '/brands/b1/saving/faces')).toBe(true)
    expect(isAccountRoute('POST', '/brands/b1/saving/connect')).toBe(true)
    expect(isAccountRoute('PUT', '/brands/b1/saving/accounts/178')).toBe(true)
    expect(isAccountRoute('DELETE', '/brands/b1/saving/accounts/178')).toBe(true)
    expect(isAccountRoute('PUT', '/brands/b1/saving/people/ana.cooks')).toBe(true)
    expect(isAccountRoute('DELETE', '/brands/b1/saving/people/ana.cooks')).toBe(true)
    expect(isAccountRoute('GET', '/capture')).toBe(false)
  })

  it('sends Google Business Profile’s routes to the server, and reads the reviews as a move', () => {
    expect(isAccountRoute('POST', '/brands/b1/google/connect')).toBe(true)
    expect(isAccountRoute('POST', '/google/connect-all')).toBe(true)
    expect(isAccountRoute('POST', '/google/callback')).toBe(true)
    expect(isAccountRoute('GET', '/brands/b1/google')).toBe(true)
    expect(isAccountRoute('PUT', '/brands/b1/google/location')).toBe(true)
    expect(isAccountRoute('DELETE', '/brands/b1/google')).toBe(true)
    expect(isAccountRoute('POST', '/brands/b1/reviews/r1/reply')).toBe(true)
    expect(isAccountRoute('POST', '/brands/b1/reviews/r1/draft')).toBe(true)
    expect(isAccountRoute('GET', '/brands/b1/reviews/r1/reply')).toBe(false)
    expect(isAccountRoute('POST', '/google/select')).toBe(false)
    expect(coreCall('GET', '/brands/b1/reviews', undefined)).toEqual({
      op: 'review.list',
      input: { brand: 'b1' },
    })
  })

  it('sends the Google Calendar routes to the server as they are', () => {
    expect(isAccountRoute('POST', '/brands/b1/gcal/connect')).toBe(true)
    expect(isAccountRoute('POST', '/gcal/connect-all')).toBe(true)
    expect(isAccountRoute('POST', '/gcal/callback')).toBe(true)
    expect(isAccountRoute('GET', '/brands/b1/gcal')).toBe(true)
    expect(isAccountRoute('PUT', '/brands/b1/gcal/calendars')).toBe(true)
    expect(isAccountRoute('DELETE', '/brands/b1/gcal')).toBe(true)
    expect(isAccountRoute('GET', '/brands/b1/gcal/calendars')).toBe(false)
    expect(isAccountRoute('PUT', '/brands/b1/gcal')).toBe(false)
    expect(isAccountRoute('POST', '/gcal/select')).toBe(false)
  })
})
