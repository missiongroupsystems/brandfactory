import {
  siFacebook,
  siGoogle,
  siGooglecalendar,
  siGoogledrive,
  siInstagram,
  siMeta,
  siPinterest,
  siTiktok,
  siWix,
  siYoutube,
  siYoutubeshorts,
} from 'simple-icons'

/**
 * The platforms' own logos, never redrawn look-alikes. Paths come from Simple Icons (CC0), which
 * publishes each brand's official glyph. LinkedIn asked Simple Icons to remove its mark; the path
 * below is that same official glyph from before the removal.
 *
 * Monochrome by default (`currentColor`): next to the interface's own type, one ink colour reads
 * calmer than five brand colours. Pass `brand` for the platform's own colour where a real app
 * would show it in colour.
 */
const LINKEDIN = {
  hex: '0A66C2',
  path: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
}

const LOGOS = {
  ig: siInstagram,
  tt: siTiktok,
  yt: siYoutube,
  shorts: siYoutubeshorts,
  li: LINKEDIN,
  fb: siFacebook,
  pinterest: siPinterest,
  // The services a brand links on the Connections page.
  meta: siMeta,
  drive: siGoogledrive,
  google: siGoogle,
  gcal: siGooglecalendar,
  wix: siWix,
} as const

export type PlatformLogoKey = keyof typeof LOGOS

export function PlatformLogo({
  platform,
  size = 14,
  brand = false,
  className = '',
}: {
  platform: PlatformLogoKey
  size?: number
  brand?: boolean
  className?: string
}) {
  const logo = LOGOS[platform]
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      // A brand's own colour is the one value that is not a design token: it belongs to the brand.
      fill={brand ? `#${logo.hex}` : 'currentColor'}
    >
      <path d={logo.path} />
    </svg>
  )
}

/**
 * Google's own "G" in its four colours (blue #4285F4, red #EA4335, yellow #FBBC05, green #34A853),
 * as Google's sign-in button draws it. The colours are Google's, not design tokens.
 */
export function GoogleG({ size = 12, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      data-logo="google-g"
      className={`shrink-0 ${className}`}
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  )
}
