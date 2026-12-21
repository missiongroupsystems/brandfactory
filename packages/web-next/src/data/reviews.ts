/**
 * Each brand's Google reviews, as Google Business Profile lists them: the stars, the reviewer, the
 * words (none, for a rating on its own) and how long ago. Invented, plausible for a Singapore
 * restaurant. A review the brand has not answered carries two replies an AI would write for it in
 * the brand's voice (`brand-kit.ts`), as the Inbox's messages do: the first is the draft, and
 * Regenerate writes the next.
 */

import type { BrandId } from './brands'

export type Stars = 1 | 2 | 3 | 4 | 5

/**
 * Where the brand's reply stands. `needs-reply`: no draft yet. `drafted`: an AI draft waits for a
 * person to post it. `posted`: the brand's reply is on Google.
 */
export type ReviewStatus = 'needs-reply' | 'drafted' | 'posted'

export interface Review {
  id: string
  brandId: BrandId
  author: string
  stars: Stars
  /** Empty for a rating with no words, which Google allows. */
  text: string
  /** How long ago it was left, in minutes, from the demo's clock (Sunday 11 October 2026, 3pm). */
  minutes: number
  /** Where the reply stood when the page loaded. */
  status: ReviewStatus
  /** Two replies in the brand's voice or by its guide; empty once posted. */
  drafts: string[]
  /**
   * For each draft, the name of the template of the brand's guide for review replies it followed
   * (`review-guides.ts`); null, or none at all, for a draft in the Brand Kit voice.
   */
  templates?: Array<string | null>
  /** The brand's reply on Google, for a posted review. */
  reply?: { text: string; minutes: number }
  /** The outlet (Google location) it came from, where the brand reads several; else none. */
  outlet?: string
  /**
   * On the core: Google's own review id. `id` is then the brand and that id, since two brands may
   * link one location and so hold the same review.
   */
  googleId?: string
  /**
   * On the core (pack 1.38.0): it came on its location's first read, as one of the old reviews
   * Google already listed. It is read for everyone: no unread dot, and the badge does not count it.
   * It stays in To reply until a reply posts.
   */
  readOnArrival?: boolean
  /** On the core (pack 1.42.0): the reviewer's profile photo on Google, when they have one. */
  photo?: string
  /** On the core (pack 1.42.0): where the review's location shows its reviews on Google. */
  link?: string
  /** On the core: the last Post reply, when it did not finish (failed: its reason code). */
  job?: { status: 'sending' | 'sent' | 'failed'; reason: string | null; text: string }
}

const H = 60
const D = 24 * H

// ── Casa Vostra: warm, quick, a little cheeky; the dough, the fire and the hands ──────────────

const CASA_VOSTRA: Review[] = [
  {
    id: 'cv-r-cold-pasta',
    brandId: 'casa-vostra',
    author: 'Wei Ling Ong',
    stars: 2,
    text: 'Waited almost 40 minutes for two pastas on a Friday night and the cacio e pepe came out lukewarm. Staff were apologetic but nobody checked on us after. Expected better for the price.',
    minutes: 3 * H,
    status: 'needs-reply',
    drafts: [
      'Thank you for taking the time to share your detailed feedback with us, Wei. We’re deeply sorry about your experience with the 40-minute wait and the lukewarm cacio e pepe. This is not the level of service we want to provide at Casa Vostra, and we would love to make this right with you. Please contact us with your details at raffles@casavostra.sg, and our team will be in touch. Thank you for your support of Casa Vostra, and we hope to have the chance to welcome you back.',
      'Thank you for taking the time to share your feedback with us, Wei. We’re truly sorry your visit did not live up to expectations, particularly with the long wait and no one checking on your table. At Casa Vostra, we hope to make all our guests feel at home, and have addressed this with the team for improvements. We hope to have the opportunity to make this right and welcome you again.',
    ],
    templates: ['Exceptionally negative review', 'Poor service'],
  },
  {
    id: 'cv-r-best-carbonara',
    brandId: 'casa-vostra',
    author: 'Daniel Koh',
    stars: 5,
    text: 'Best carbonara in Singapore, no contest. You can watch them roll the pasta in the window. Tiramisu is huge, share it.',
    minutes: 9 * H,
    status: 'drafted',
    drafts: [
      'Ciao, Daniel! Thank you for the kind words – it warms our hearts to hear that you enjoyed the food, especially the carbonara. We’ll be sure to share this with our kitchen team. We look forward to seeing you again!',
      'Ciao, Daniel! Thank you for taking the time to share your experience with us, and we’re glad to hear you enjoyed your time with us! It means a lot to hear that you enjoyed the carbonara and the pasta rolled in the window, and we look forward to welcoming you again soon.',
    ],
    templates: ['Food', 'General positive review'],
  },
  {
    id: 'cv-r-stars-only',
    brandId: 'casa-vostra',
    author: 'Hafiz Rahman',
    stars: 4,
    text: '',
    minutes: 1 * D + 2 * H,
    status: 'needs-reply',
    // A rating with no words: the guide's template with the name and the email, no model call.
    drafts: [
      "Thank you for visiting, Hafiz, and for taking the time to share your experience with us. If there's anything else you'd like to share about your visit, we're always happy to hear from you at raffles@casavostra.sg. We hope to see you again soon!",
    ],
    templates: ['Rating without review'],
  },
  {
    id: 'cv-r-birthday',
    brandId: 'casa-vostra',
    author: 'Priya Nair',
    stars: 5,
    text: "Celebrated my mum's birthday here. The team brought out a candle in the tiramisu without us asking and sang in Italian. The margherita was perfect, blistered crust and so much basil.",
    minutes: 2 * D + 5 * H,
    status: 'drafted',
    drafts: [
      'Thank you for celebrating with us, Priya! We’re glad to hear you enjoyed your experience and that we were able to make your mum’s birthday with us feel special. Thank you for taking the time to share your experience with us, and we look forward to welcoming you again!',
      'Ciao, Priya! Thank you for the kind words – it warms our hearts to hear that you enjoyed the food, especially the margherita. We’ll be sure to share this with our kitchen team. We look forward to seeing you again!',
    ],
    templates: ['Special occasion', 'Food'],
  },
  {
    id: 'cv-r-noisy',
    brandId: 'casa-vostra',
    author: 'James Whitfield',
    stars: 3,
    text: 'Food is good, especially the ravioli, but it is very loud at lunch and the tables are close together. Hard to have a business conversation.',
    minutes: 4 * D,
    status: 'needs-reply',
    drafts: [
      'James, thank you, and we are glad the ravioli landed. Lunch at Raffles City gets lively. Ask for the corner tables by the window when you book: they are the quiet ones, and we will keep one for you.',
      'James, fair point. We are a busy kitchen and it shows at noon. Book ahead and tell us it is a work lunch: we will seat you away from the pass. The ravioli will be the same, filled by hand this morning.',
    ],
  },
  {
    id: 'cv-r-gluten',
    brandId: 'casa-vostra',
    author: 'Sarah Lim',
    stars: 5,
    text: 'They have gluten free pasta and the server knew exactly what was safe for me. Rare to feel this looked after.',
    minutes: 8 * D,
    status: 'posted',
    drafts: [],
    reply: {
      text: 'Sarah, thank you. Everyone deserves a plate of pasta they do not have to worry about. Ask for Aldo next time, he will look after you again.',
      minutes: 7 * D,
    },
  },
  {
    id: 'cv-r-overcharged',
    brandId: 'casa-vostra',
    author: 'Kenneth Tay',
    stars: 1,
    text: 'Charged for a bottle of water we never ordered and the service charge was added twice. Had to point it out myself. Pizza was fine.',
    minutes: 12 * D,
    status: 'posted',
    drafts: [],
    reply: {
      text: 'Kenneth, we are sorry. A bill should never need checking. We have fixed the double charge on our system, and the refund for the water and the extra service charge is on its way to your card.',
      minutes: 11 * D,
    },
  },
  {
    id: 'cv-r-lunch-set',
    brandId: 'casa-vostra',
    author: 'Michelle Goh',
    stars: 4,
    text: 'The weekday lunch set is great value. Pasta of the day plus a drink. Only wish they had more seats.',
    minutes: 19 * D,
    status: 'posted',
    drafts: [],
    reply: {
      text: 'Michelle, we wish we had more seats too. Come at 11:45 and the window bar is yours. Thank you!',
      minutes: 18 * D,
    },
  },
]

// ── Temper: low-lit, unhurried, a sommelier who is never a snob; short lines ──────────────────

const TEMPER: Review[] = [
  {
    id: 'tp-r-rude-sommelier',
    brandId: 'temper',
    author: 'Grace Chua',
    stars: 2,
    text: 'Asked for something light and not too dry. The staff member made us feel stupid for not knowing the grapes. Wine was nice in the end but the attitude put us off.',
    minutes: 5 * H,
    status: 'needs-reply',
    drafts: [
      'Grace, we are sorry. Not knowing the grape is the best way to start, and nobody should feel small at our bar. We have spoken with the team. Come back and ask for Louis: he will pour you something light, and talk you through it only if you want.',
      'Grace, that is not the room we want to be. Curious, never a snob: that is the rule, and we broke it. Your next glass is on us. Tell us "light, not too dry" and we will take it from there.',
    ],
  },
  {
    id: 'tp-r-orange-wine',
    brandId: 'temper',
    author: 'Marcus Lee',
    stars: 5,
    text: 'Came for one glass, stayed three hours. The orange wine from Jura was incredible and the staff talked us through every pour without being pretentious.',
    minutes: 20 * H,
    status: 'drafted',
    drafts: [
      'Marcus, one glass to three hours is exactly the point. The Jura is still on the pour, until it runs out. Stay a while next time too.',
      'Thank you, Marcus. Skin contact from Jura, and an evening that ran long. That is a good night at Temper. See you between dinner and the last train.',
    ],
  },
  {
    id: 'tp-r-date-night',
    brandId: 'temper',
    author: 'Nadia Ismail',
    stars: 5,
    text: 'Perfect date spot. Dim lighting, good music at a volume you can talk over, and the burrata is unreal.',
    minutes: 2 * D + 3 * H,
    status: 'needs-reply',
    drafts: [
      'Nadia, low light, a good record and the burrata. We could not have said it better. Come back for a glass and stay a while.',
      'Thank you, Nadia. A room to talk in is the whole idea. Ask about the new skin contact by the glass next time.',
    ],
  },
  {
    id: 'tp-r-pricey',
    brandId: 'temper',
    author: 'Alvin Tan',
    stars: 3,
    text: 'Lovely room and good wines but $24 a glass adds up quickly. The snacks are tiny for the price.',
    minutes: 3 * D + 6 * H,
    status: 'drafted',
    drafts: [
      'Alvin, thank you for the honest note. Every wine on the list has a smaller pour too, if you want to try more without the bill climbing. And we hear you on the snacks: the kitchen is looking at the portions.',
      'Alvin, fair. Natural wine from small growers costs what it costs, but you should leave feeling it was worth it. Ask for a taste before a glass, always free. We are looking at the snacks.',
    ],
  },
  {
    id: 'tp-r-stars-only',
    brandId: 'temper',
    author: 'Rachel Yeo',
    stars: 5,
    text: '',
    minutes: 5 * D,
    status: 'needs-reply',
    drafts: [
      'Thank you, Rachel. Come back for a glass soon.',
      'Five stars, thank you Rachel. The next pour is waiting.',
    ],
  },
  {
    id: 'tp-r-booking',
    brandId: 'temper',
    author: 'Oliver Grant',
    stars: 4,
    text: 'Great list, knowledgeable team. Booking system lost our reservation but they found us a spot at the bar quickly.',
    minutes: 9 * D,
    status: 'posted',
    drafts: [],
    reply: {
      text: 'Oliver, sorry about the booking, and thank you for taking the bar. Best seat in the room, if you ask us.',
      minutes: 9 * D - 4 * H,
    },
  },
  {
    id: 'tp-r-anniversary',
    brandId: 'temper',
    author: 'Siti Aminah',
    stars: 5,
    text: 'They remembered it was our anniversary and poured us a glass of something special. Small touch, big impression.',
    minutes: 16 * D,
    status: 'posted',
    drafts: [],
    reply: {
      text: 'Siti, happy anniversary. Here is to many more glasses, and many more evenings in the in-between.',
      minutes: 15 * D,
    },
  },
]

// ── Carlitos: loud, warm, Spanish at heart; the dish, the region, the person behind the bar ───

const CARLITOS: Review[] = [
  {
    id: 'cl-r-cold-croquetas',
    brandId: 'carlitos',
    author: 'Benjamin Ng',
    stars: 1,
    text: 'Croquetas were cold in the middle, like they were frozen and not heated through. When we told the waiter he just shrugged. Disappointing because we love this place.',
    minutes: 2 * H,
    status: 'needs-reply',
    drafts: [
      'Benjamin, we are sorry. A croqueta should be molten all the way through, and a shrug is not how we answer at Carlitos. Javier, our head chef, has the fryer timings up on the wall again. Come back, and the first round of croquetas is on us.',
      'Benjamin, that is not Carlitos, and you deserved better than a shrug. We have talked with the team about it. Tell us when you are coming in: we will make the croquetas ourselves, hot from the fryer, on the house.',
    ],
  },
  {
    id: 'cl-r-bravas',
    brandId: 'carlitos',
    author: 'Isabel Martínez',
    stars: 5,
    text: 'As a Spaniard living here, this is the closest thing to a real Madrid bar. Bravas are spot on and the jamón is cut fresh off the leg.',
    minutes: 7 * H,
    status: 'drafted',
    drafts: [
      '¡Isabel, muchas gracias! From someone who knows Madrid, that means everything. The jamón stays on the bone, the bravas stay spicy. Come back and bring your friends to share.',
      'Isabel, that is the best thing anyone could say to us. A neighbourhood bar, the Madrid way, in Joo Chiat. Next round of bravas, order two. You will want both.',
    ],
  },
  {
    id: 'cl-r-group',
    brandId: 'carlitos',
    author: 'Ravi Shankar',
    stars: 4,
    text: 'Came with a group of 10, the sharing menu was great value and the sangria jugs kept coming. Got a bit loud but that is the vibe.',
    minutes: 1 * D + 4 * H,
    status: 'drafted',
    drafts: [
      'Ravi, ten people, jugs of sangria and a loud table. That is how tapas should be shared. Thank you for bringing the whole group, come back soon.',
      'Loud is the point, Ravi. Thank you for bringing ten friends to share the table. Next time ask Carlos for the jamón board, the one he keeps for big groups.',
    ],
  },
  {
    id: 'cl-r-slow',
    brandId: 'carlitos',
    author: 'Hannah Wong',
    stars: 3,
    text: 'Tapas tasted great but came out very slowly, one plate every 15 minutes. We were still hungry when we left.',
    minutes: 3 * D,
    status: 'needs-reply',
    drafts: [
      'Hannah, thank you, and sorry you left hungry. Tapas should come to the table one after another, not one every quarter of an hour. We have changed how the kitchen sends plates on busy nights. Come back and let us show you.',
      'Hannah, we are glad the tapas tasted right, and sorry for the wait between plates. That is on us. Next time, tell the bar you are in a hurry and we will send the first three together.',
    ],
  },
  {
    id: 'cl-r-paella',
    brandId: 'carlitos',
    author: 'Tom Fischer',
    stars: 5,
    text: 'Paella with the crispy bottom, perfect. Friendly staff who actually explain where everything comes from.',
    minutes: 6 * D,
    status: 'needs-reply',
    drafts: [
      'Tom, the socarrat is the best part and you found it. Thank you! Next time ask about the Valencian rice, our cook will tell you the whole story.',
      'Thank you, Tom. Crispy at the bottom, Valencian rice, and a cook who likes to talk about it. That is our paella. See you at the bar.',
    ],
  },
  {
    id: 'cl-r-wrong-order',
    brandId: 'carlitos',
    author: 'Melissa Chen',
    stars: 2,
    text: 'Our order got mixed up with another table and we waited 30 minutes for the right food. They took one dish off the bill which was nice.',
    minutes: 10 * D,
    status: 'posted',
    drafts: [],
    reply: {
      text: 'Melissa, sorry for the mix-up and the wait. We have changed how the bar numbers its tables so it does not happen again. Next time, the first round is on us.',
      minutes: 10 * D - 6 * H,
    },
  },
  {
    id: 'cl-r-regular',
    brandId: 'carlitos',
    author: 'Desmond Low',
    stars: 5,
    text: 'My Friday night regular. Ask for the gambas al ajillo and bread to mop it up.',
    minutes: 21 * D,
    status: 'posted',
    drafts: [],
    reply: {
      text: 'Desmond, see you Friday. The gambas will be sizzling and the bread is already cut.',
      minutes: 20 * D,
    },
  },
]

export const REVIEWS_BY_BRAND: Record<BrandId, Review[]> = {
  'casa-vostra': CASA_VOSTRA,
  temper: TEMPER,
  carlitos: CARLITOS,
}
