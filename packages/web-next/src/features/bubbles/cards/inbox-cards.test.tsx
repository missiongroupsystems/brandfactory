import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { BrandProvider } from '@/features/schedule/posts-store'

import { ClearedCard, ReplyCard, SentToCard } from './inbox-cards'
import type { Card as Model } from './model'

const card = (kind: string, input: Model['input']): Model => ({
  key: `${kind}:cv-soggy-pizza`,
  kind: kind as Model['kind'],
  id: 'cv-soggy-pizza',
  brand: 'casa-vostra',
  verb: 'Done',
  removed: false,
  tool: 'inbox.reply',
  input,
})

describe('the Inbox cards', () => {
  // `/inbox` opens on the reviews: a card about a message opens the messages.
  it('opens the messages, not the reviews', () => {
    const { unmount } = render(
      <BrandProvider>
        <ReplyCard model={card('reply', { text: 'Sorry.' })} index={0} />
      </BrandProvider>,
    )
    expect(screen.getByRole('link')).toHaveAttribute('href', '/inbox?view=dms')
    unmount()
    render(
      <BrandProvider>
        <SentToCard model={card('sent-to', { people: ['Marco'] })} index={0} />
      </BrandProvider>,
    )
    expect(screen.getByRole('link')).toHaveAttribute('href', '/inbox?view=dms')
  })

  it('opens the messages for cleared noise too', () => {
    render(
      <BrandProvider>
        <ClearedCard model={{ ...card('cleared', {}), snapshot: 3 }} index={0} />
      </BrandProvider>,
    )
    expect(screen.getByRole('link')).toHaveAttribute('href', '/inbox?view=dms')
  })
})
