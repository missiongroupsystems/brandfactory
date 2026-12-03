import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { BrandProvider } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

import { InboxPage, MarkRead } from './inbox-page'
import { resetInbox } from './inbox-store'

// On the core, with a comment and a DM that came through Meta's webhook. The inbox store gets the
// brand's state; requests are kept and answered at once.
const hydrators = vi.hoisted(() => [] as Array<(brandId: string, state: Remote.BrandState) => void>)
const requests = vi.hoisted(() => [] as string[])
const server = vi.hoisted(() => ({ refuse: false, refuseLate: false }))
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  onState: (h: (brandId: string, state: Remote.BrandState) => void) => {
    if ((new Error().stack ?? '').includes('inbox-store')) hydrators.push(h)
    return () => undefined
  },
  onAccount: () => () => undefined,
  push: (_brandId: string, send: () => Promise<unknown>) => void send(),
  sent: (_brandId: string, send: () => Promise<unknown>) =>
    send().then(
      () => null,
      () => 'Refused',
    ),
  request: async (method: string, path: string) => {
    requests.push(`${method} ${path}`)
    if (server.refuse) throw new Error('Refused')
    // Refused once the reply's motion is over and the row has left.
    if (server.refuseLate)
      await new Promise((_, no) => setTimeout(() => no(new Error('Refused')), 2000))
    return {}
  },
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/inbox',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn() }),
}))
if (!window.matchMedia) {
  window.matchMedia = () =>
    ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList
}

const row = (id: string, kind: 'comment' | 'dm', fromName: string, text: string) => ({
  id,
  platform: 'ig',
  kind,
  fromName,
  fromHandle: kind === 'comment' ? `@${fromName}` : '',
  text,
  receivedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
  doneAt: null,
  sentTo: [],
  external: true,
})

const load = () =>
  act(() =>
    hydrators[0]!('casa-vostra', {
      brand: { id: 'casa-vostra' },
      inbox: {
        people: [],
        messages: [
          row('meta-dm', 'dm', 'Instagram user', 'A table at 8 tonight?'),
          row('meta-comment', 'comment', 'guest', 'Do you do takeaway?'),
        ],
      },
    }),
  )

beforeEach(() => {
  act(() => resetInbox())
  requests.length = 0
  server.refuse = false
  server.refuseLate = false
})

describe('comments and DMs from Instagram and Facebook on the core', () => {
  it('shows them, sends a reply to Meta, and hides a comment there', async () => {
    render(
      <BrandProvider>
        <InboxPage view="messages" />
      </BrandProvider>,
    )
    load()
    fireEvent.click(screen.getByRole('button', { name: /Do you do takeaway/ }))
    // No AI replies for a real message: the team writes its own.
    const box = await screen.findByPlaceholderText('Write a reply')
    fireEvent.change(box, { target: { value: 'Yes, from 6pm.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    // The reply goes at once, while its "Sent" shows: a tab closed then does not lose it.
    expect(requests).toContain('POST /brands/casa-vostra/inbox/meta-comment/meta-reply')
    // The row leaves once its "Sent" has shown.
    await waitFor(
      () => expect(screen.queryByRole('button', { name: /Do you do takeaway/ })).toBeNull(),
      { timeout: 3000 },
    )
    fireEvent.click(screen.getByRole('button', { name: /A table at 8/ }))
    // A DM cannot be hidden: only comments can.
    expect(screen.queryByRole('button', { name: 'Hide' })).toBeNull()
  })

  it('keeps a replied message on screen through its "Sent", though a reload says it is done', async () => {
    render(
      <BrandProvider>
        <InboxPage view="messages" />
      </BrandProvider>,
    )
    load()
    fireEvent.click(screen.getByRole('button', { name: /Do you do takeaway/ }))
    fireEvent.change(await screen.findByPlaceholderText('Write a reply'), {
      target: { value: 'Yes, from 6pm.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    // The core's change signal reloads the brand while "Sent" still shows.
    act(() =>
      hydrators[0]!('casa-vostra', {
        brand: { id: 'casa-vostra' },
        inbox: {
          people: [],
          messages: [
            row('meta-dm', 'dm', 'Instagram user', 'A table at 8 tonight?'),
            { ...row('meta-comment', 'comment', 'guest', 'Do you do takeaway?'), doneAt: 'now' },
          ],
        },
      }),
    )
    expect(screen.getByRole('button', { name: /Do you do takeaway/ })).toBeInTheDocument()
    expect(screen.getByText(/Sent on Instagram/)).toBeInTheDocument()
    // Then the row leaves, as its motion ends.
    await waitFor(
      () => expect(screen.queryByRole('button', { name: /Do you do takeaway/ })).toBeNull(),
      { timeout: 3000 },
    )
  })

  it('ends the "Sent" and keeps the message when the server refuses the reply', async () => {
    server.refuse = true
    render(
      <BrandProvider>
        <InboxPage view="messages" />
      </BrandProvider>,
    )
    load()
    fireEvent.click(screen.getByRole('button', { name: /Do you do takeaway/ }))
    fireEvent.change(await screen.findByPlaceholderText('Write a reply'), {
      target: { value: 'Yes, from 6pm.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(screen.queryByText(/Sent on Instagram/)).toBeNull())
    await new Promise((r) => setTimeout(r, 1600))
    expect(screen.getByRole('button', { name: /Do you do takeaway/ })).toBeInTheDocument()
  })

  it('keeps the words of a reply the server refused late, with the line that it did not send', async () => {
    server.refuseLate = true
    render(
      <BrandProvider>
        <InboxPage view="messages" />
      </BrandProvider>,
    )
    // A message the demo seeded on the server: no Meta behind it.
    act(() =>
      hydrators[0]!('casa-vostra', {
        brand: { id: 'casa-vostra' },
        inbox: {
          people: [],
          messages: [{ id: 'cv-soggy-pizza', doneAt: null, sentTo: [] }],
        },
      }),
    )
    fireEvent.change(await screen.findByRole('textbox', { name: /Reply to Rachel Tan/ }), {
      target: { value: 'Sorry, Rachel.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: /Rachel Tan/ })).toBeNull(), {
      timeout: 3000,
    })
    // The refusal comes after the row left: the message is back, its words ready to send again.
    fireEvent.click(await screen.findByRole('button', { name: /Rachel Tan/ }, { timeout: 3000 }))
    expect(await screen.findByText(/Your reply did not send/)).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /Reply to Rachel Tan/ })).toHaveValue(
      'Sorry, Rachel.',
    )
  }, 10_000)

  it('says so beside Mark all as read when a brand has more open items than it marks', () => {
    act(() =>
      hydrators[0]!('casa-vostra', {
        brand: { id: 'casa-vostra' },
        inbox: {
          people: [],
          messages: Array.from({ length: 1001 }, (_, i) =>
            row(`meta-${i}`, 'dm', `Guest ${i}`, 'Hi'),
          ),
        },
      }),
    )
    render(<MarkRead scope={['casa-vostra']} />)
    expect(screen.getByText('Marks up to 1,000 a brand; the rest stay unread.')).toBeInTheDocument()
  })

  it('hides a comment on the platform', async () => {
    render(
      <BrandProvider>
        <InboxPage view="messages" />
      </BrandProvider>,
    )
    load()
    fireEvent.click(screen.getByRole('button', { name: /Do you do takeaway/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Hide' }))
    // Nothing was sent, so the leaving card says nothing went.
    expect(screen.queryByText(/Sent on/)).toBeNull()
    await waitFor(() =>
      expect(requests).toContain('POST /brands/casa-vostra/inbox/meta-comment/meta-hide'),
    )
  })

  it('says a reply Meta refused did not send, with its words ready to send again', async () => {
    render(
      <BrandProvider>
        <InboxPage view="messages" />
      </BrandProvider>,
    )
    act(() =>
      hydrators[0]!('casa-vostra', {
        brand: { id: 'casa-vostra' },
        inbox: {
          people: [],
          messages: [
            {
              ...row('meta-dm', 'dm', 'Ana Lim', 'A table at 8 tonight?'),
              replyStatus: 'failed',
              replyText: 'Yes, see you at 8.',
            },
            { ...row('meta-sent', 'dm', 'Ben', 'Thanks!'), replyStatus: 'sent' },
          ],
        },
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: /A table at 8/ }))
    expect(
      await screen.findByText(
        /Your reply did not send. Send it again, or answer in the Instagram app./,
      ),
    ).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Write a reply')).toHaveValue('Yes, see you at 8.')
    fireEvent.click(screen.getByRole('button', { name: /Thanks!/ }))
    expect(await screen.findByPlaceholderText('Write a reply')).toHaveValue('')
    expect(screen.queryByText(/did not send/)).toBeNull()
  })

  it('keeps the open message and its reply when a new one arrives above it', async () => {
    render(
      <BrandProvider>
        <InboxPage view="messages" />
      </BrandProvider>,
    )
    load()
    const box = await screen.findByPlaceholderText('Write a reply')
    const open = screen.getByRole('article').getAttribute('aria-label')
    fireEvent.change(box, { target: { value: 'Half written' } })
    // A new DM, newer than the rest, lands first in the list.
    act(() =>
      hydrators[0]!('casa-vostra', {
        brand: { id: 'casa-vostra' },
        inbox: {
          people: [],
          messages: [
            {
              ...row('meta-new', 'dm', 'Cara', 'Just landed'),
              receivedAt: new Date().toISOString(),
            },
            row('meta-dm', 'dm', 'Instagram user', 'A table at 8 tonight?'),
            row('meta-comment', 'comment', 'guest', 'Do you do takeaway?'),
          ],
        },
      }),
    )
    expect(screen.getByRole('button', { name: /Just landed/ })).toBeInTheDocument()
    expect(screen.getByRole('article').getAttribute('aria-label')).toBe(open)
    expect(screen.getByPlaceholderText('Write a reply')).toHaveValue('Half written')
  })
})
