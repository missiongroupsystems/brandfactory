import type { Metadata } from 'next'

import { LegalPage, Mail } from '@/components/legal'

export const metadata: Metadata = { title: 'Privacy Policy · brand base' }

export default function Page() {
  return (
    <LegalPage title="Privacy Policy" updated="29 December 2026">
      <section>
        <p>
          brand base is a social media workspace for brands and their marketing teams, operated by
          Mission Group, to plan and publish each brand&rsquo;s social media posts. This page says
          what it keeps, why, and where.
        </p>
      </section>
      <section>
        <h2>What we keep</h2>
        <ul>
          <li>For each person with an account: their email address and name, to sign them in.</li>
          <li>
            For each brand: its content, such as posts, captions, pictures and videos, ideas, shoots
            and the brand kit.
          </li>
          <li>
            For each social account, once it is connected: its account id, display name and profile
            picture, and its access tokens, which are kept encrypted.
          </li>
        </ul>
      </section>
      <section>
        <h2>Why</h2>
        <p>
          Only to plan posts and to publish them on the brand&rsquo;s behalf, to answer the people
          who write to the brand, to show the team how its posts did, and to help it find and work
          with creators. We do not sell any of it, and we do not use it for advertising.
        </p>
      </section>
      <section>
        <h2>Where</h2>
        <p>
          Sign-in, brand data and files are kept with Supabase, in Singapore. The app&rsquo;s server
          runs on Fly.io, in Singapore. The website is served by Vercel, which sees each
          visitor&rsquo;s IP address to deliver it. Where a team chooses to post through Make
          instead of signing in with Facebook, Make receives the post&rsquo;s caption, its pictures
          or video and the account&rsquo;s id.
        </p>
        <p>
          Some features ask an AI model, which brand base reaches through OpenRouter: suggested
          topics for a creator (from their username, category, bio and the team&rsquo;s notes and
          topics), a draft reply to a Google review (from the review, the reviewer&rsquo;s first
          name and the brand&rsquo;s name and way of writing), and Bubbles, the assistant (from what
          a person asks it and the brand&rsquo;s content it reads to answer, which can include
          comments and messages in the Inbox). Access tokens are never sent to a model.
        </p>
      </section>
      <section>
        <h2>Connected accounts</h2>
        <p>
          A connected account can be disconnected at any time in Connections. Disconnecting it
          deletes what brand base keeps for it (its id, display name, profile picture and access
          tokens), so brand base can no longer use it.
        </p>
        <p>
          For TikTok, brand base keeps the account&rsquo;s id, display name, profile picture and
          access tokens, and for each video sent to the inbox, how the send went and TikTok&rsquo;s
          reference for it. Those send records stay with the post until the post or the brand is
          deleted, or until you ask us to delete them. It uses them to show which account is
          connected, to send a video to the account&rsquo;s TikTok inbox as a draft, and to read the
          account&rsquo;s public videos and their views, likes, comments and shares, which it shows
          to the team on the Feed. It reads the videos from TikTok each time the Feed shows them and
          does not store them. The only content it sends to TikTok is the video a person on the team
          chooses to send. It does not post to TikTok.
        </p>
        <p>
          The TikTok access tokens are kept, encrypted, while the account is connected, and renewed
          before they expire for as long as TikTok allows. Disconnecting the account asks TikTok to
          withdraw brand base&rsquo;s access, and brand base deletes its copy of the tokens either
          way. If your TikTok account was connected to brand base and you are not on the team that
          connected it, write to <Mail /> and we delete what we keep for it.
        </p>
      </section>
      <section id="facebook-and-instagram">
        <h2>Facebook and Instagram</h2>
        <p>
          A brand&rsquo;s owner or admin connects its Facebook Page, and the Instagram account
          linked to it, by signing in with Facebook. brand base keeps the Page&rsquo;s id and name,
          the Instagram account&rsquo;s id and username, and the Page&rsquo;s access token, which is
          kept encrypted. It does not keep the person&rsquo;s own Facebook token or profile.
        </p>
        <p>
          It uses them only for what this section says. It publishes the posts, Reels and stories a
          person on the team approves, at the time they choose, and shows the team the comments and
          messages people send the brand&rsquo;s Page and Instagram account, so the team can answer
          them. It keeps each comment and message (its words, the sender&rsquo;s name or username,
          when it came, and the ids an answer needs) with the brand, with the answer and who on the
          team wrote it. It sends only the answer a person on the team writes, and hides a comment
          only when a person asks. A comment or message is kept until the brand disconnects Meta or
          we are asked to delete it; a Facebook comment or an Instagram message its writer deletes
          is deleted here too. The Feed shows the account&rsquo;s newest posts and their views,
          likes, comments and shares, and Connections shows the Page&rsquo;s and the account&rsquo;s
          profile pictures; both are read from Meta each time and not stored.
        </p>
        <p>
          For the Insights page, brand base reads the Instagram account&rsquo;s own posts, Reels and
          stories and keeps, for each, its caption, address, picture, date and counts, such as
          reach, views, likes, comments, shares and saves. It also keeps the account&rsquo;s own
          totals for each day, such as followers, reach and profile visits. These are totals: they
          do not say who saw or liked a post. Only the brand&rsquo;s team sees them, to learn which
          posts work.
        </p>
        <p>
          A team also keeps a list of creators it may work with, and the accounts it invites to post
          with it. For each one with an Instagram business or creator account, brand base reads what
          Instagram shows publicly: the name, profile picture, bio and number of followers, and the
          likes and comments on the newest posts. It keeps the name, picture, bio and followers, and
          an engagement rate worked out from those posts. It uses the bio to suggest topics, such as
          &ldquo;coffee&rdquo;. The team may add what the creator tells it, such as an email, a
          phone number, an address, dietary needs, their rates and past work together. That is not
          from Instagram, and only people on the team can open the contact details. A creator can
          write to <Mail /> and we delete what we keep about them within 30 days.
        </p>
        <p>
          A company can also add Instagram accounts of its own that take shared posts, and list the
          people who may use them. When one of them shares a reel or a post there by DM, brand base
          keeps their Instagram id for that account only, their Instagram name and username, the
          post&rsquo;s address on Instagram and the start of its caption when Meta gives them, and a
          copy of the reel or post, saved to the brand they pick. It answers only to ask which brand
          and to say what it did. While the account is added, a shared post its sender deletes is
          deleted here too. To pick those people, an owner or admin sees the name, username and
          profile picture of who wrote to the account lately, read from Instagram and not kept. When
          someone not on the list shares a post to an account used only for this, brand base answers
          nothing and keeps only their name and username, shown to the company for 30 days so it can
          add them. An owner or admin removes such an account on the Save by DM page, not in
          Connections: its token is deleted at once, and its Page stops sending brand base messages
          unless a brand still uses it. The posts people saved stay in Ideas.
        </p>
        <p>
          To delete what brand base keeps from Facebook and Instagram, disconnect Meta in
          Connections: the Page, the Instagram account, the token, and the comments and messages
          that came through them are deleted at once, and the Page stops sending brand base new
          ones. The posts and counts on the Insights page stay with the brand, so the team keeps its
          history; write to <Mail /> and we delete them within 30 days. Removing brand base in
          Facebook&rsquo;s settings (Settings &amp; privacy, Business integrations) stops its
          access. If your Page was connected and you are not on the team that connected it, write to{' '}
          <Mail /> and we delete what we keep for it within 30 days.
        </p>
      </section>
      <section>
        <h2>How long</h2>
        <p>
          We keep a brand&rsquo;s content while its team uses brand base for that brand, and a
          person&rsquo;s account while they use it. When either ends, we delete it on request, or
          when it is no longer needed.
        </p>
      </section>
      <section>
        <h2>Your browser</h2>
        <p>
          brand base keeps your sign-in, the last brand you opened and the accounts you last picked
          in your browser&rsquo;s storage. It uses no advertising or tracking cookies.
        </p>
      </section>
      <section>
        <h2>Changes</h2>
        <p>
          When this policy changes, the date at the top changes too. We tell account holders by
          email about any important change.
        </p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>
          To ask what we keep about you, or to have it corrected or deleted: <Mail />.
        </p>
      </section>
    </LegalPage>
  )
}
