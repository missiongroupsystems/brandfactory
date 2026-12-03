const FLOW = 'bb-pinterest-flow'

/**
 * Which sign-in left for Pinterest, so that the return page can lead back to where it started
 * when the sign-in fails: the state Pinterest sends back is sealed.
 */
export function keepPinterestFlow(flow: 'all' | 'brand') {
  try {
    window.sessionStorage.setItem(FLOW, flow)
  } catch {
    // No storage: the return page leads to the moodboard.
  }
}

export function pinterestFlow(): 'all' | 'brand' {
  try {
    return window.sessionStorage.getItem(FLOW) === 'all' ? 'all' : 'brand'
  } catch {
    return 'brand'
  }
}
