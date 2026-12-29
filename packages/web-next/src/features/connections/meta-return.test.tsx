import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { resetSaving } from '@/features/ideate/capture'
import type * as Remote from '@/lib/remote'

import { MetaReturn } from './meta-return'

// The server answers the person's Pages, then links the one picked.
const replace = vi.hoisted(() => vi.fn())
const requests = vi.hoisted(() => [] as { call: string; body: unknown }[])
const pages = vi.hoisted(() => ({
  list: [] as { id: string; name: string; igUsername: string | null }[],
  webhooks: true,
  missing: [] as string[],
  instagramRefused: null as string | null,
  /** The sign-in was for a save account. */
  saves: false,
}))
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  request: async (method: string, path: string, body?: unknown) => {
    requests.push({ call: `${method} ${path}`, body })
    if (path === '/meta/callback')
      return { brandId: 'casa', choice: 'sealed', pages: pages.list, saves: pages.saves }
    if (path === '/meta/select')
      return {
        ...(pages.saves && { saves: 'mission.saves' }),
        webhooks: pages.webhooks,
        missing: pages.missing,
        instagramRefused: pages.instagramRefused,
      }
    return {}
  },
  loadBrand: async () => ({}),
}))
vi.mock('@/features/schedule/posts-store', () => ({ useBrand: () => ({ setBrandId: vi.fn() }) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }))

beforeEach(() => {
  requests.length = 0
  replace.mockClear()
  pages.webhooks = true
  pages.missing = []
  pages.instagramRefused = null
  pages.saves = false
  resetSaving()
})

describe('the page Facebook returns to', () => {
  it('links the only Page at once, then opens Connections', async () => {
    pages.list = [{ id: '1001', name: 'Casa Vostra', igUsername: 'casavostra' }]
    render(<MetaReturn code="c" state="s" declined={null} />)
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/brand/connections'))
    expect(requests).toEqual([
      { call: 'POST /meta/callback', body: { code: 'c', state: 's' } },
      { call: 'POST /meta/select', body: { choice: 'sealed', pageId: '1001' } },
    ])
  })

  it('says when the only Page came with no Instagram account', async () => {
    pages.list = [{ id: '1002', name: 'Casa Events', igUsername: null }]
    render(<MetaReturn code="c" state="s" declined={null} />)
    expect(await screen.findByText(/no Instagram account came with its Page/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Connections' })).toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()
  })

  it('names the permission, not the Page, when Instagram was refused on Facebook', async () => {
    pages.list = [{ id: '1002', name: 'Casa Events', igUsername: null }]
    pages.missing = ['instagram_basic']
    render(<MetaReturn code="c" state="s" declined={null} />)
    expect(await screen.findByText(/these permissions: instagram_basic/)).toBeInTheDocument()
    expect(screen.queryByText(/no Instagram account came with its Page/)).toBeNull()
  })

  it('asks which Page is the brand’s when there are several, and links the one picked', async () => {
    pages.list = [
      { id: '1001', name: 'Casa Vostra', igUsername: 'casavostra' },
      { id: '1002', name: 'Casa Events', igUsername: null },
    ]
    render(<MetaReturn code="c" state="s" declined={null} />)
    expect(await screen.findByText('Which Page is this brand’s?')).toBeInTheDocument()
    expect(screen.getByText('No Instagram account')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Casa Events'))
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/brand/connections'))
    expect(requests[1]).toEqual({
      call: 'POST /meta/select',
      body: { choice: 'sealed', pageId: '1002' },
    })
  })

  it('says so when the Page links but its comments and DMs will not reach the Inbox', async () => {
    pages.list = [{ id: '1001', name: 'Casa Vostra', igUsername: 'casavostra' }]
    pages.webhooks = false
    render(<MetaReturn code="c" state="s" declined={null} />)
    expect(await screen.findByText(/will not reach the Inbox/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Connections' })).toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()
  })

  it('names the permissions Facebook did not give, and who can add them, after the link', async () => {
    pages.list = [{ id: '1001', name: 'Casa Vostra', igUsername: 'casavostra' }]
    pages.webhooks = false
    pages.missing = ['pages_messaging', 'instagram_manage_messages']
    render(<MetaReturn code="c" state="s" declined={null} />)
    expect(
      await screen.findByText(
        'Facebook did not give brand base these permissions: pages_messaging, instagram_manage_messages. Ask the Meta app admin to add them, then connect again.',
      ),
    ).toBeInTheDocument()
    // One reason only: the missing permissions explain the Inbox too.
    expect(screen.queryByText(/will not reach the Inbox/)).not.toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()
  })

  it('says Instagram was not linked, and why, when another brand holds it', async () => {
    pages.list = [{ id: '1001', name: 'Casa Vostra', igUsername: 'casavostra' }]
    pages.instagramRefused = 'this Instagram account belongs to another brand'
    render(<MetaReturn code="c" state="s" declined={null} />)
    expect(
      await screen.findByText(
        'Facebook is connected, but Instagram is not: this Instagram account belongs to another brand.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Connections' })).toBeInTheDocument()
  })

  it('adds a save account and opens Save by DM, with nothing linked to the brand', async () => {
    pages.saves = true
    pages.list = [
      { id: '1001', name: 'Mission Saves', igUsername: 'mission.saves' },
      { id: '1002', name: 'Casa Vostra', igUsername: 'casavostra' },
    ]
    render(<MetaReturn code="c" state="s" declined={null} />)
    expect(await screen.findByText('Which account takes shared posts?')).toBeInTheDocument()
    fireEvent.click(screen.getByText('@mission.saves'))
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/saving'))
    expect(requests.map((r) => r.call)).toEqual(['POST /meta/callback', 'POST /meta/select'])
  })

  it('says when posts shared to a new save account will not save yet', async () => {
    pages.saves = true
    pages.webhooks = false
    pages.list = [{ id: '1001', name: 'Mission Saves', igUsername: 'mission.saves' }]
    render(<MetaReturn code="c" state="s" declined={null} />)
    expect(await screen.findByText(/@mission.saves is added, but/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Save by DM' })).toHaveAttribute(
      'href',
      '/saving',
    )
    expect(replace).not.toHaveBeenCalled()
  })

  it('shows Facebook’s reason when the sign-in was declined, and sends no code', () => {
    render(<MetaReturn code={null} state="s" declined="Access was not allowed on Facebook." />)
    expect(
      screen.getByText('Facebook was not connected. Access was not allowed on Facebook.'),
    ).toBeInTheDocument()
    expect(requests).toEqual([])
    expect(screen.getByRole('link', { name: 'Back to Connections' })).toBeInTheDocument()
  })

  it('goes back to Save by DM when a save account’s sign-in was declined', () => {
    sessionStorage.setItem('brandbase.saving', '1')
    try {
      render(<MetaReturn code={null} state="s" declined="No." />)
      expect(screen.getByRole('link', { name: 'Back to Save by DM' })).toHaveAttribute(
        'href',
        '/saving',
      )
    } finally {
      sessionStorage.clear()
    }
  })
})
