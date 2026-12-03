/**
 * Each brand's guide for its replies to Google reviews, as the client wrote it in the Google Doc
 * "Brand Autoreply Templates - Google Reviews": the tone, the words to adopt and to avoid, the
 * contact emails and one template per kind of review. The words of each template are the
 * client's own, placeholders included ("[Name]", "{Name}", "[dish names]"); the AI drafts fill
 * them from the review only. The demo reads it, and the pack's migration
 * `0037_review_guides.sql` loads it into the brands that exist (`packs/brandbase/demo/review-guides.ts`
 * writes that SQL from this file, and a test keeps the two the same).
 *
 * Every brand in the doc has a guide. Firebird's and Willow's came in the doc's second export;
 * their serious-complaint replies keep the manager's signature as the client wrote it.
 */

export type Sentiment = 'positive' | 'mixed' | 'negative'

/** One kind of review, and the reply the brand writes to it. */
export interface ReplyCase {
  /** Unique in the guide. */
  id: string
  sentiment: Sentiment
  /** The doc's heading: "Compliments on food". */
  label: string
  /** When the case applies, in a few words, if the label does not say it. */
  when: string
  /**
   * A rating with no words: the reply is the template with only the name and the email filled,
   * written with no model call, for a rating from `minStars` to `maxStars`.
   */
  noText: boolean
  minStars: number
  maxStars: number
  /** The template, as written. */
  text: string
}

/** An outlet's email, for the reviews of its Google location. */
export interface OutletEmail {
  /** The outlet's name, as the doc gives it: "Raffles City". It also finds the location by name. */
  label: string
  email: string
  /** The Google location's id, once known; null finds it by the label in the location's name. */
  location: string | null
}

export interface ReviewGuide {
  /** How the replies sound. */
  tone: string
  /** A way to write, and the way it replaces. */
  pairs: Array<{ adopt: string; avoid: string }>
  /** The email a reply gives when no outlet's email fits; empty for none. */
  email: string
  emails: OutletEmail[]
  cases: ReplyCase[]
}

type Extra = Partial<Pick<ReplyCase, 'when' | 'noText' | 'minStars' | 'maxStars'>>

function reply(
  id: string,
  sentiment: Sentiment,
  label: string,
  text: string,
  extra: Extra = {},
): ReplyCase {
  return { id, sentiment, label, when: '', noText: false, minStars: 1, maxStars: 5, text, ...extra }
}

/** A rating with no words, from `min` to `max` stars. */
const noText = (min: number, max: number): Extra => ({
  noText: true,
  minStars: min,
  maxStars: max,
  when:
    min === max
      ? `No written review; ${min} ${min === 1 ? 'star' : 'stars'}`
      : `No written review; ${min}–${max} stars`,
})

const PETRA: ReviewGuide = {
  tone: 'Warm, conversational, personal and sincere, without being overly formal or sounding like a corporate customer service response.',
  pairs: [],
  email: 'hello@petrarestaurant.sg',
  emails: [],
  cases: [
    reply(
      'general-positive',
      'positive',
      'General positive review',
      "Thank you, [Name]! We're so glad you enjoyed [specific highlights from the review]. [Personalised acknowledgement of dishes, team members, special occasion or constructive feedback, where relevant.] We look forward to welcoming you back soon.",
    ),
    reply(
      'food',
      'positive',
      'Compliments on food',
      "Thank you, [Name]! We're delighted you enjoyed the meal, especially our [dish names]. We'll be sure to share your kind words with the kitchen. We look forward to having you back at our table soon.",
    ),
    reply(
      'team-member',
      'positive',
      'Compliments on team members',
      "Thank you, [Name]! We're so glad you had a lovely experience with us. [Team member's name] will be delighted to read your kind words, and we're lucky to have [him/her/them] on our team. We look forward to seeing you again soon.",
    ),
    reply(
      'occasion',
      'positive',
      'Celebrations and special occasions',
      "Thank you, [Name], and [acknowledge special occasion]! We're so glad you chose to celebrate with us at Petra, and that [specific highlight] made it a memorable occasion. We look forward to welcoming you back for many more.",
    ),
    reply(
      'no-text-positive',
      'positive',
      'Five-star rating with no written feedback',
      "Thank you, [Name]! We're so glad you enjoyed your time with us at Petra and look forward to welcoming you back soon.",
      noText(5, 5),
    ),
    reply(
      'mixed',
      'mixed',
      'General mixed review',
      "Thank you, [Name]! We're so glad you enjoyed [positive highlights], and we appreciate your honest feedback on [area of improvement]. We've shared your comments with our [kitchen/service] team and will certainly take them on board. We look forward to welcoming you back for an even better experience.",
    ),
    reply(
      'general-negative',
      'negative',
      'General negative review',
      "Thank you for your honest feedback, [Name]. We're truly sorry that [specific issue and acknowledgement of the guest's circumstances]. This isn't the experience we want for our guests, and we'll be addressing your feedback with our team. [Invitation to reach out directly, where necessary.] We'd love the opportunity to welcome you back and give you a better experience.",
    ),
    reply(
      'service',
      'negative',
      'Poor service or long waiting times',
      "We're truly sorry to hear about your experience, [Name], particularly [specific service issue]. We want every guest at Petra to feel welcomed and well looked after, and we're sorry we fell short on this occasion. We'll be addressing this with our team and appreciate you bringing it to our attention. We hope to have the opportunity to welcome you back.",
    ),
    reply(
      'food-quality',
      'negative',
      'Concerns about food quality or execution',
      "Thank you for your honest feedback, [Name]. We're sorry to hear that [specific dishes or concerns] fell short of your expectations. We put a great deal of care into what comes out of our kitchen, and we'll be sharing your feedback with our chefs. We'd love the opportunity to give you a better dining experience on your next visit.",
    ),
    reply(
      'serious',
      'negative',
      'Serious complaints',
      "We're truly sorry for how your visit turned out, [Name], especially [acknowledge specific circumstances]. We recognise that we could have handled the situation better, and we'd appreciate the opportunity to look into this further. If you're open to it, please reach out to us at hello@petrarestaurant.sg so we can follow up with you personally. We'd love the chance to make things right.",
    ),
  ],
}

const CASA_VOSTRA: ReviewGuide = {
  tone: '',
  pairs: [],
  email: '',
  emails: [
    { label: 'Raffles City', email: 'raffles@casavostra.sg', location: null },
    { label: 'Tampines Mall', email: 'tampines@casavostra.sg', location: null },
    { label: 'JEM', email: 'jem@casavostra.sg', location: null },
    { label: 'Wisma Atria', email: 'wisma@casavostra.sg', location: null },
  ],
  cases: [
    reply(
      'general-positive',
      'positive',
      'General positive review',
      'Ciao, {Name}! Thank you for taking the time to share your experience with us, and we’re glad to hear you enjoyed your time with us! It means a lot to hear that you enjoyed [any specific thing reviewer mentions], and we look forward to welcoming you again soon.',
    ),
    reply(
      'food',
      'positive',
      'Food',
      'Ciao, {Name}! Thank you for the kind words – it warms our hearts to hear that you enjoyed the food, especially the [specific dish if any]. We’ll be sure to share this with our kitchen team. We look forward to seeing you again!',
    ),
    reply(
      'service',
      'positive',
      'Service',
      "Ciao, {Name}! Thank you for the kind words – we're so glad our team made you feel at home. [Staff] will be delighted to hear this, and we look forward to welcoming you back soon!",
    ),
    reply(
      'occasion',
      'positive',
      'Special occasion',
      'Thank you for celebrating with us, {Name}! We’re glad to hear you enjoyed your experience and that we were able to make your [occasion] with us feel special. Thank you for taking the time to share your experience with us, and we look forward to welcoming you again!',
    ),
    reply(
      'no-text-positive',
      'positive',
      'Rating without review',
      "Thank you for visiting, {Name}, and for taking the time to share your experience with us. If there's anything else you'd like to share about your visit, we're always happy to hear from you at [relevant outlet email]. We hope to see you again soon!",
      noText(4, 5),
    ),
    reply(
      'general-negative',
      'negative',
      'General negative review',
      "Hi {Name}, we're sorry to hear this. This is not the experience we want anyone to have at Casa Vostra. We'd like to understand what happened and make it right. Please email [relevant outlet email] with your visit details and our team will follow up personally.",
    ),
    reply(
      'general-negative-2',
      'negative',
      'General negative review, second wording',
      "Thank you for the honest feedback, {Name}. We're sorry your visit didn't live up to the experience you expect from us. We take this seriously and have passed it to the outlet team. Please drop us an email at [relevant outlet email] and our team will be in touch.",
    ),
    reply(
      'food-quality',
      'negative',
      'Food quality',
      'Hi {Name}, thank you for sharing your honest feedback with us. We are sorry the food fell short of expectations. We take great care of the quality of food that we put on the table, and this is certainly not the experience we want guests to take away. Your feedback has been shared with the kitchen team for improvements, and we hope to have the chance to welcome you back again in the future.',
    ),
    reply(
      'dining-limit',
      'negative',
      'Dining limit',
      'Hi {Name}, thank you for taking the time to share your feedback with us. We apologise that your experience [felt rushed/was cut short/specific issue]. We seek your understanding that particularly during busy periods, we keep seatings to a set time so we can welcome more guests from the queue.',
    ),
    reply(
      'service-poor',
      'negative',
      'Poor service',
      'Thank you for taking the time to share your feedback with us, {Name}. We’re truly sorry your visit did not live up to expectations, particularly with [service issue]. At Casa Vostra, we hope to make all our guests feel at home, and have addressed this with the team for improvements. We hope to have the opportunity to make this right and welcome you again.',
    ),
    reply(
      'serious',
      'negative',
      'Exceptionally negative review',
      'Thank you for taking the time to share your detailed feedback with us, {Name}. We’re deeply sorry about your experience with [specific issue]. This is not the level of [service/food/other] we want to provide at Casa Vostra, and we would love to make this right with you. Please contact us with your details at [relevant outlet email], and our team will be in touch. Thank you for your support of Casa Vostra, and we hope to have the chance to welcome you back.',
    ),
    reply(
      'no-text-negative',
      'negative',
      'Rating without review',
      'Hi, thank you for leaving us a rating. It seems that your experience did not live up to expectations, and we’d like to understand how we can do better. Please email [relevant outlet email] with your details and feedback, and our team will be in touch.',
      noText(1, 3),
    ),
  ],
}

const CHIN_MEE_CHIN: ReviewGuide = {
  tone: '',
  pairs: [],
  email: 'hello@chinmeechin.sg',
  emails: [],
  cases: [
    reply(
      'general-positive',
      'positive',
      'General positive review',
      'Hello {Name}! We’re glad you enjoyed your visit to Chin Mee Chin, especially the [specific mentions]. Thank you for taking the time to share your experience, and we hope to welcome you again soon.',
    ),
    reply(
      'regulars',
      'positive',
      'Memories/Regulars',
      'Hello {Name}! Thank you for taking the time to share your experience with us. It means a lot that Chin Mee Chin has been part of your [mornings / family visits / childhood / other] for so long, and we hope to continue making more memories with you. See you again soon!',
    ),
    reply(
      'first-time',
      'positive',
      'First-time visitors/Tourists',
      'Thank you for stopping by, {Name}! We are delighted that your first Chin Mee Chin experience was a good one, and that you enjoyed [specific mentions]. We hope to see you again the next time you’re in [the area / Singapore]!',
    ),
    reply(
      'no-text-positive',
      'positive',
      'Rating without review',
      'Thank you for the rating, we’re glad you enjoyed your experience at Chin Mee Chin!',
      noText(4, 5),
    ),
    reply(
      'general-negative',
      'negative',
      'General negative review',
      'Hi {Name}, thank you for sharing your feedback. We’re sorry your visit with us fell short of expectations, particularly [specific incident]. This is not the experience we want our guests to have, and we have addressed the feedback with our team. We hope to have the chance to welcome you again in the future.',
    ),
    reply(
      'service',
      'negative',
      'Service Quality',
      "Thank you for the feedback, {Name}, and we're sorry about [specific issue]. We aim to make everyone feel welcome at Chin Mee Chin, and we've shared this with the team for improvements. We hope to have the chance to welcome you back again.",
    ),
    reply(
      'not-the-same',
      'negative',
      'Food not the same',
      'Thank you for sharing your honest feedback, {Name}. As a [long-time customer/regular/other], we value your input as we carry Chin Mee Chin into a new century. Your feedback has been shared with the team to look into. Thank you for your support of Chin Mee Chin over the years, and we hope to continue welcoming you back.',
    ),
    reply(
      'serious',
      'negative',
      'Exceptionally negative experience',
      'Hi {Name}, thank you for bringing this to our attention. We are sorry about the [specific issue]. This is certainly not the experience we want our guests to have at Chin Mee Chin. Rest assured your feedback has been addressed with the team for improvements.\n\nWe’d love for the opportunity to make things right. Please reach out to us at hello@chinmeechin.sg with your details, and our team will personally be in touch.',
    ),
    reply(
      'no-text-negative',
      'negative',
      'Rating without review',
      'Hi {Name}, we’re sorry it seems your visit did not live up to expectations. We’d love to hear more about how we could improve – please email us with your details and feedback at hello@chinmeechin.sg and our team will be in touch.',
      noText(1, 3),
    ),
  ],
}

const CARLITOS: ReviewGuide = {
  tone: 'Warm, convivial and personable, reflecting the relaxed hospitality of a neighbourhood Spanish tapas bar.',
  pairs: [],
  email: 'hola@carlitos.sg',
  emails: [],
  cases: [
    reply(
      'general-positive',
      'positive',
      'General positive review',
      "Thank you so much for the lovely review, [Name]! 😊 We're delighted you had a wonderful time at Carlitos and look forward to welcoming you back again soon!",
    ),
    reply(
      'no-text-positive',
      'positive',
      '5-star review with no written feedback',
      'Thank you so much for the 5 stars, [Name]! 😊 We look forward to welcoming you back to Carlitos soon!',
      noText(5, 5),
    ),
    reply(
      'food',
      'positive',
      'Compliments on food',
      "Thank you so much, [Name]! We're delighted you enjoyed the food, especially the [Dish] and [Dish]. We'll be sure to pass your kind words on to Chef Carlos and the kitchen team. We look forward to having you back for more tapas soon!",
    ),
    reply(
      'service',
      'positive',
      'Compliments on service',
      "Thank you for the lovely review, [Name]! 😊 We're so glad our team made you feel welcome and well looked after. We look forward to seeing you again soon!",
    ),
    reply(
      'team-member',
      'positive',
      'Compliments on a specific team member',
      "Thank you so much, [Name]! We're delighted you enjoyed your time with us, and [Team Member] will be so happy to hear your kind words. We look forward to welcoming you back again soon!",
    ),
    reply(
      'ambience',
      'positive',
      'Compliments on ambience and atmosphere',
      "Thank you so much, [Name]! We're so glad you enjoyed the lively atmosphere at Carlitos. Good tapas, good company and a little taste of Spain are what we're all about. We look forward to having you back soon!",
    ),
    reply(
      'authenticity',
      'positive',
      'Compliments on authenticity of Spanish food',
      "¡Muchas gracias, [Name]! We're delighted that our tapas brought back fond memories of Spain. It's always wonderful to hear that what we do resonates with those who love Spanish food as much as we do. We look forward to welcoming you back!",
    ),
    reply(
      'regulars',
      'positive',
      'Returning guests and regulars',
      "Thank you so much, [Name]! It always means a lot to us when our guests keep coming back. We're so glad Carlitos has become one of your favourite spots, and we look forward to many more evenings of tapas and wine together!",
    ),
    reply(
      'first-time',
      'positive',
      'First-time guests',
      "Thank you so much for giving Carlitos a try, [Name]! 😊 We're delighted your first visit was such an enjoyable one. There's plenty more to discover on our menu, and we look forward to welcoming you back!",
    ),
    reply(
      'recommending',
      'positive',
      'Guests recommending Carlitos to others',
      'Thank you so much for the lovely review and recommendation, [Name]! It means a great deal to Chef Carlos and the team. We look forward to welcoming you and your friends back for more tapas soon!',
    ),
    reply(
      'mixed',
      'mixed',
      'Mixed review',
      "Thank you so much for your thoughtful review, [Name]! We're delighted you enjoyed the [Positive Aspect], and we appreciate your honest feedback on [Area of Improvement]. We'll share this with the team as we continue to refine what we do. We look forward to welcoming you back again soon!",
    ),
    reply(
      'general-negative',
      'negative',
      'General negative review',
      "Thank you for taking the time to share your feedback, [Name]. We're sorry your experience at Carlitos fell short of your expectations. We'd appreciate the opportunity to understand more about your visit and where things went wrong. Please feel free to contact us directly at hola@carlitos.sg so we can look into this further.",
    ),
    reply(
      'no-text-negative',
      'negative',
      '1–2 star review with no written feedback',
      "We're sorry to see that your experience at Carlitos wasn't a positive one, [Name]. We'd really appreciate hearing more about your visit and where we could have done better. Please feel free to reach out to us at hola@carlitos.sg.",
      noText(1, 2),
    ),
    reply(
      'food-quality',
      'negative',
      'Negative feedback on food quality',
      "Thank you for your feedback, [Name]. We're sorry the food didn't live up to your expectations. We take great pride in our tapas and would appreciate understanding more about which dishes fell short and why. We'll share your feedback with Chef Carlos and the kitchen team, and we hope to have the opportunity to give you a better experience in the future.",
    ),
    reply(
      'service-poor',
      'negative',
      'Poor service experience',
      "Thank you for bringing this to our attention, [Name]. We're truly sorry that the service you received fell short of the warm and attentive hospitality we aim to provide at Carlitos. We'll be addressing your feedback with our team and would appreciate the opportunity to make things right. Please feel free to contact us directly at hola@carlitos.sg.",
    ),
    reply(
      'rude-staff',
      'negative',
      'Rude or dismissive staff',
      "We're truly sorry to hear about your interaction with our team, [Name]. Every guest should feel welcome and well looked after at Carlitos, and the experience you've described falls short of that. We'd like to understand exactly what happened and address this with the team involved. Please reach out to us at hola@carlitos.sg so we can follow up with you personally.",
    ),
    reply(
      'pricing',
      'negative',
      'Disappointment over pricing or value for money',
      "Thank you for sharing your feedback, [Name]. We're sorry you left feeling that your meal didn't offer the value you had expected. Our tapas are prepared with care and quality ingredients, following the Spanish tradition of ordering several plates to share. That said, we understand that the quality of the food, service and overall experience all need to justify the spend, and we appreciate your feedback.",
    ),
  ],
}

const TEMPER: ReviewGuide = {
  tone: "Warm, polished, personable and quietly confident. Compared to the current responses, we should dial back the overt enthusiasm slightly and introduce more considered language that reflects Temper's positioning as a wine-led restaurant and lounge.\n\nThe responses should feel like they're coming from a gracious host who remembers their guests, rather than a customer service representative working through a list of reviews.",
  pairs: [
    { adopt: 'Warm, understated appreciation', avoid: 'Excessive enthusiasm' },
    { adopt: 'Thoughtful, conversational language', avoid: 'Generic customer service language' },
    { adopt: 'Confident but gracious responses', avoid: 'Overly apologetic or defensive language' },
    {
      adopt: 'References to food, wine and hospitality where relevant',
      avoid: 'Forcing brand messaging into every response',
    },
    { adopt: 'Personalised acknowledgements', avoid: 'Repeating the review verbatim' },
    { adopt: 'Varied, natural closing lines', avoid: 'Ending every response with the same CTA' },
    { adopt: 'Minimal punctuation', avoid: 'Multiple exclamation marks and emojis' },
    { adopt: 'Temper', avoid: 'temper / TEMPER' },
  ],
  email: 'enquiries@temper.sg',
  emails: [],
  cases: [
    reply(
      'no-text-positive',
      'positive',
      '5-Star Rating (No Written Feedback)',
      'Thank you, [Name], for the five stars! We appreciate your support and look forward to welcoming you back to Temper.',
      noText(5, 5),
    ),
    reply(
      'general-positive',
      'positive',
      'General positive review',
      "Thank you, [Name], for the kind words. We're delighted you had such a lovely evening with us and look forward to having you back at Temper soon.",
    ),
    reply(
      'team-member',
      'positive',
      'Compliments on a specific team member',
      "Thank you, [Name]. We're so pleased you were well looked after. [Staff Name] will be delighted to hear your kind words. We look forward to welcoming you back to Temper.",
    ),
    reply(
      'occasion',
      'positive',
      'Special Occasions (Birthdays, Anniversaries & Celebrations)',
      "Thank you, [Name], for choosing to spend such a special occasion with us. We're delighted to have been part of your celebration and hope to share many more memorable evenings with you.",
    ),
    reply(
      'recommending',
      'positive',
      'Guests Recommending Temper to Others',
      "Thank you, [Name]. It means a great deal to us that you'd recommend Temper to others. We're delighted you enjoyed your time with us and look forward to welcoming you and your friends in the future.",
    ),
    reply(
      'mixed',
      'mixed',
      'Mixed review',
      "Thank you, [Name]. We're pleased to hear that you enjoyed [positive aspect] and appreciate your thoughtful feedback regarding [area of improvement]. We'll share this with the relevant team as we continue to refine the experience at Temper. We hope to welcome you back soon.",
    ),
    reply(
      'general-negative',
      'negative',
      'General Negative Experience',
      "Thank you, [Name], for taking the time to share your experience. We're sorry that your visit fell short of the standard of hospitality we aim to deliver at Temper. We'd appreciate the opportunity to understand more about what happened and would welcome you to reach out to us at enquiries@temper.sg.",
    ),
    reply(
      'no-text-negative',
      'negative',
      '1-Star Rating (No Written Feedback)',
      "Thank you for your feedback, [Name]. We're sorry to see that your experience at Temper did not meet expectations. Should you be open to sharing more about your visit, we'd appreciate the opportunity to hear from you at enquiries@temper.sg.",
      noText(1, 1),
    ),
    reply(
      'reservation',
      'negative',
      'Reservation & Seating Issues',
      "Thank you, [Name]. We're sorry for the way your reservation was handled and for the inconvenience this caused. We recognise that a seamless experience begins well before guests are seated, and we will be reviewing this with our reservations and front-of-house teams.",
    ),
    reply(
      'serious',
      'negative',
      'Serious complaint',
      "Thank you, [Name], for bringing this matter to our attention. We're concerned to hear about your experience and take the points you've raised seriously. We'd appreciate the opportunity to look into this further. Please reach out to us at enquiries@temper.sg with your visit details so that our management team can follow up with you directly.",
    ),
  ],
}

const FIREBIRD: ReviewGuide = {
  tone: "Firebird's responses should reflect the restaurant's character: warm, welcoming and polished, with a personal touch. The tone should feel genuine and conversational while maintaining a sense of refinement.",
  pairs: [],
  email: 'enquiries@firebirdbysuetomi.sg',
  emails: [],
  cases: [
    reply(
      'general-positive',
      'positive',
      'General Positive Experience',
      "Thank you, [Name], for spending an evening with us at Firebird. We're so pleased to hear that you had a memorable experience. We'll be sure to share your kind words with the team. We look forward to having you back at the counter.",
    ),
    reply(
      'food',
      'positive',
      'Compliments on Food',
      "Thank you, [Name]! We're delighted that you enjoyed the courses, especially [specific dish]. There's a lot of care that goes into bringing each ingredient to life over the wood fire, and we'll be sure to pass your compliments on to Chef Alvin and the kitchen team. We hope to have you back to try more of our creations.",
    ),
    reply(
      'chefs',
      'positive',
      'Compliments on the Chefs & Counter Experience',
      "Thank you, [Name]! We're glad you enjoyed the experience at our counter and had the chance to see our team in action. We'll be sure to share your kind words with Chef Alvin and the kitchen team. It would be lovely to have you back for another evening with us.",
    ),
    reply(
      'service',
      'positive',
      'Compliments on Service, Sake & Hospitality',
      "Thank you, [Name]! We're so pleased to hear that our team [staff member name] made you feel welcome throughout the evening. We'll be sure to pass along your compliments, and look forward to welcoming you back for another meal and perhaps a few more sake discoveries as well.",
    ),
    reply(
      'occasion',
      'positive',
      'Special Occasions & Recommendations',
      "Thank you, [Name], for choosing Firebird for your [occasion] and for recommending us to others. We're honoured to have been part of your celebration and delighted that the evening left a lasting impression. We look forward to welcoming you and your guests back for more occasions together.",
    ),
    reply(
      'mixed',
      'mixed',
      'Positive Experience with Areas for Improvement',
      "Thank you for sharing your experience, [Name]. We're pleased to hear that you appreciated [positive highlights], but regret that [specific issue] could have been better. We want every part of the evening, from the food to the service, to come together seamlessly, and appreciate you bringing this to our attention and your feedback will be shared with the team.",
    ),
    reply(
      'mixed-food',
      'mixed',
      'Food, Portions & Menu Feedback',
      "Thank you for your feedback, [Name]. We're sorry to hear that [specific dish, portion size or aspect of the menu] did not quite meet your expectations and affected your overall experience. We appreciate you taking the time to share your perspective, and will pass your comments on to Chef Alvin and the kitchen team for review. We hope to have the opportunity to welcome you back for a more pleasant experience.",
    ),
    reply(
      'mixed-service',
      'mixed',
      'Service & Overall Experience Feedback',
      "Thank you for taking the time to share your feedback, [Name]. We're glad you appreciated [positive highlights], but regret that [specific service issue or aspect of the experience] fell short of what you had hoped for. We want our guests to feel comfortable and well looked after throughout their time with us, and your comments will be shared with the team for review. We hope to have the chance to welcome you back.",
    ),
    reply(
      'general-negative',
      'negative',
      'General Negative Experience',
      "Thank you for bringing this to our attention, [Name]. We're truly sorry to hear that your visit to Firebird did not meet your expectations, particularly regarding [specific issue]. We take pride in the experience we create, from our wood-fire cooking to the hospitality of our team, and regret that we fell short on this occasion.\nWe would appreciate the opportunity to better understand your experience and address your concerns. We hope to have the chance to welcome you back on a better note.",
    ),
    reply(
      'serious',
      'negative',
      'Serious Complaints Requiring Personal Follow-Up',
      "Thank you for taking the time to share your feedback, [Name]. I'm truly sorry to hear that your experience at Firebird fell short of your expectations, particularly regarding [specific issues]. This is certainly not the experience we want our guests to leave with, and I would appreciate the opportunity to look into your concerns personally.\nPlease feel free to reach me directly at enquiries@firebirdbysuetomi.sg so that I can follow up with you.\nI hope to hear from you soon.\nWarm regards,\nJacky Su\nRestaurant Manager | Firebird by Suetomi",
    ),
  ],
}

const WILLOW: ReviewGuide = {
  tone: "Warm, personal and sincere, with a refined and understated approach. Responses should reflect Willow's standards of a Michelin-starred contemporary Asian dining and hospitality, without sounding overly formal or corporate. Acknowledge each guest's experience thoughtfully, and where possible, personalise responses to reflect specific dishes, team members or occasions mentioned in the review.",
  pairs: [],
  email: 'hello@willowrestaurant.sg',
  emails: [],
  cases: [
    reply(
      'general-positive',
      'positive',
      'General Positive Experience',
      "Thank you, [Name], for taking the time to share your experience with us. We're delighted to hear you enjoyed your time at Willow. We look forward to welcoming you back soon.",
    ),
    reply(
      'food',
      'positive',
      'Compliments on Food & Specific Dishes',
      "Thank you, [Name]! We're pleased you enjoyed the meal, particularly our [specific dish]. We'll be sure to share your kind words with Chef Nicolas and our kitchen team. We look forward to having you back to experience more of our seasonal creations.",
    ),
    reply(
      'chef',
      'positive',
      'Compliments on Chef Nicolas & the Culinary Team',
      "Thank you, [Name]! We're delighted to hear that you enjoyed Chef Nicolas's cooking and the experience our kitchen team has put together. We look forward to welcoming you back to Willow.",
    ),
    reply(
      'service',
      'positive',
      'Compliments on Service & Hospitality',
      "Thank you, [Name]! We're so pleased to hear that our team [can add staff member name] made your visit a memorable one. We believe great hospitality is an important part of the dining experience, and we're glad you felt well looked after. We look forward to welcoming you back.",
    ),
    reply(
      'occasion',
      'positive',
      'Special Occasions (Birthdays, Anniversaries & Celebrations)',
      "Thank you, [Name], for choosing to celebrate your [occasion] with us. It was our pleasure to be part of such a special occasion, and we're delighted to hear you enjoyed your experience at Willow. We hope it made for some lovely memories and look forward to welcoming you back for many more.",
    ),
    reply(
      'recommending',
      'positive',
      'Guests Recommending Willow to Others',
      "Thank you, [Name]. We're grateful for your recommendation and pleased to hear that you had a memorable experience at Willow. Your support means a lot to our team, and we look forward to welcoming you and your guests back in the future.",
    ),
    reply(
      'mixed',
      'mixed',
      'Positive Experience with Areas for Improvement',
      "Thank you, [Name], for sharing your feedback with us. We're pleased to hear you enjoyed [positive highlights], and appreciate you bringing [area of improvement] to our attention. We've shared your comments with the relevant team and will certainly take them on board as we continue to refine the dining experience at Willow. We hope to have the opportunity to welcome you back.",
    ),
    reply(
      'mixed-food',
      'mixed',
      'Food & Menu Feedback',
      "Thank you, [Name], for your honest feedback. We're glad you enjoyed [positive highlights], though we're sorry to hear that [specific dish or aspect of the menu] did not quite meet your expectations. We appreciate you sharing your thoughts and will pass them along to Chef Nicolas and our kitchen team. We hope to welcome you back for another experience.",
    ),
    reply(
      'mixed-service',
      'mixed',
      'Service & Hospitality Feedback',
      "Thank you, [Name], for taking the time to share your experience. We're glad you appreciated [positive highlights], and regret to hear that [specific service issue] did not meet your expectations. We believe every guest should feel welcomed and well looked after at Willow, and appreciate you bringing this to our attention. Your feedback has been shared with our service team for review, and we hope to have the opportunity to welcome you back.",
    ),
    reply(
      'general-negative',
      'negative',
      'General Negative Experience',
      "Thank you for taking the time to share your feedback, [Name]. We're truly sorry to hear that your experience at Willow fell short of your expectations, particularly regarding [specific issue]. We hold ourselves to a high standard of food and hospitality, and regret that we did not deliver the experience you deserved on this occasion.\nWe appreciate you bringing this to our attention and would value the opportunity to better understand your experience. We hope to have the chance to address your concerns and welcome you back to Willow for a more positive experience.",
    ),
    reply(
      'no-text-negative',
      'negative',
      'One-Star Rating',
      "Thank you for your feedback, [Name]. We're sorry to see that your experience at Willow did not meet your expectations. We'd appreciate the opportunity to understand more about your experience and how we could have done better. If you're open to sharing more, please reach us at hello@willowrestaurant.sg. We look forward to hearing from you.",
      noText(1, 1),
    ),
    reply(
      'food-quality',
      'negative',
      'Food Quality & Execution',
      "Thank you for sharing your feedback, [Name]. We're sorry to hear that [specific dish or aspect of the meal] fell short of your expectations. Our kitchen takes great care in the preparation and execution of each dish, and we regret that this was not reflected in your experience.\nWe'll be sharing your comments with Chef Nicolas and our kitchen team for further review. We appreciate you bringing this to our attention and hope to have the opportunity to welcome you back.",
    ),
    reply(
      'value',
      'negative',
      'Portion Sizes & Value for Money',
      "Thank you for your honest feedback, [Name]. We're sorry to hear that the portion sizes and overall dining experience did not meet your expectations. We understand that these are important aspects of the dining experience, and appreciate you sharing your perspective with us.\nYour comments will be shared with our team and we hope to have the opportunity to welcome you back and provide an experience that leaves a better impression.",
    ),
    reply(
      'service-negative',
      'negative',
      'Poor Service & Hospitality',
      "Thank you for taking the time to share your feedback, [Name]. We're truly sorry that the service and hospitality during your visit did not meet your expectations, particularly regarding [specific service issue]. We want every guest to feel welcomed and well looked after at Willow, and regret that we fell short on this occasion.\nYour comments have been shared with our service team and we appreciate you bringing this to our attention and hope to have the opportunity to welcome you back for a better experience.",
    ),
    reply(
      'reservation',
      'negative',
      'Reservation & Seating Issues',
      "Thank you for bringing this to our attention, [Name]. We're sorry for the inconvenience caused by [specific reservation or seating issue]. We recognise that a good dining experience begins well before guests arrive at the table, and regret that we fell short in this regard.\nWe'll be reviewing your feedback with our reservations and front-of-house teams. We appreciate your understanding and hope to have the opportunity to welcome you back.",
    ),
    reply(
      'experience',
      'negative',
      'Dining Experience & Expectations',
      "Thank you for sharing your feedback, [Name]. We're deeply sorry to hear that the overall dining experience did not meet your expectations, particularly regarding [specific aspect, such as pacing, ambience or menu progression]. We appreciate that every part of the experience contributes to an enjoyable visit, and regret that we fell short on this occasion.\nYour feedback has been shared with the relevant team and we hope to have the opportunity to welcome you back for a more enjoyable experience.",
    ),
    reply(
      'serious',
      'negative',
      'Serious Complaints Requiring Personal Follow-Up',
      "Thank you for taking the time to share your feedback with us, [Name]. I'm truly sorry to hear that your experience at Willow did not meet your expectations, particularly regarding [specific issues]. We take great pride in the dining experience and hospitality we offer, and I sincerely regret that we fell short on this occasion.\nI would be grateful for the opportunity to look into your experience and better understand your concerns. Please feel welcome to reach me directly at hello@willowrestaurant.sg, so that I may follow up with you personally.\nI hope to hear from you soon.\nWarm regards,\nKit Chan\nGeneral Manager | Willow Restaurant",
    ),
  ],
}

/**
 * The guides by brand id. Petra, Chin Mee Chin, Firebird and Willow are production brands the
 * demo does not show; the demo shows Casa Vostra's, Carlitos's and Temper's.
 */
export const REVIEW_GUIDES: Readonly<Record<string, ReviewGuide>> = {
  petra: PETRA,
  'casa-vostra': CASA_VOSTRA,
  'chin-mee-chin': CHIN_MEE_CHIN,
  carlitos: CARLITOS,
  temper: TEMPER,
  firebird: FIREBIRD,
  willow: WILLOW,
}
