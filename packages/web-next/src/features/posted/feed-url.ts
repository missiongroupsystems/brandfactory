import { type Platform, PLATFORMS } from './model'

/**
 * The Feed page's address, with no `'use client'`: the routes read it on the server, where a
 * client module's exports are references, not values. `/feed`, or `/feed?on=fb` on a platform.
 */
export const feedUrl = (on?: Platform) => (on ? `/feed?on=${on}` : '/feed')

/** The platform an address names, or undefined. */
export const platformIn = (on: string | null | undefined): Platform | undefined =>
  PLATFORMS.find((p) => p === on)
