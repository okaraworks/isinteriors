/**
 * Practical, free growth steps for an interior design studio in Nairobi.
 * Progress and notes are saved per item in the studio admin (Marketing tab).
 */
export interface PlaybookItem {
  id: string
  title: string
  detail: string
  cadence?: 'Once' | 'Weekly' | 'Monthly' | 'Every project'
  link?: { label: string; href: string }
}

export const playbook: { group: string; intro: string; items: PlaybookItem[] }[] = [
  {
    group: 'Get found',
    intro: 'Most clients search “interior designer near me” on Google Maps before they visit any website.',
    items: [
      { id: 'gbp', title: 'Claim and complete your Google Business Profile', detail: 'Category “Interior designer”, the areas you serve, hours, phone and WhatsApp, and 10+ project photos. Use your tracked website link (below) so you can see what it brings in.', cadence: 'Once', link: { label: 'Google Business Profile', href: 'https://www.google.com/business/' } },
      { id: 'gbp-posts', title: 'Post on your Google profile', detail: 'One photo or short update a week (a finished room, a material, an offer). Active profiles rank higher in Maps.', cadence: 'Weekly' },
      { id: 'search-console', title: 'Submit the sitemap to Google and Bing', detail: 'Add the site in Google Search Console and Bing Webmaster Tools and submit isoeinteriors.web.app/sitemap.xml. Then see which searches find you.', cadence: 'Once', link: { label: 'Search Console', href: 'https://search.google.com/search-console' } },
      { id: 'nap', title: 'Use the same name, phone and address everywhere', detail: 'Google trusts businesses whose details match across the website, Google, Instagram, Facebook, Houzz and directories.', cadence: 'Once' },
      { id: 'directories', title: 'List the studio on Houzz and local directories', detail: 'Free profiles with project photos bring backlinks and referrals. Link to your website with a tracked link.', cadence: 'Once', link: { label: 'Houzz', href: 'https://www.houzz.com/' } },
    ],
  },
  {
    group: 'Social content',
    intro: 'Interiors sell visually. Consistency beats volume.',
    items: [
      { id: 'ig-plan', title: 'Instagram: 3 posts a week', detail: 'One project carousel, one Reel (before/after or a walk-through), one detail (material, joinery, lighting). Stories during installs.', cadence: 'Weekly' },
      { id: 'reels', title: 'Short video on Reels and TikTok', detail: '15–30 second transformations and site-visit moments. Post the same clip to both. Your before/after clip is a strong first one.', cadence: 'Weekly' },
      { id: 'pinterest', title: 'Pin every project photo', detail: 'A free Pinterest business account; each pin links to the project page. Pins keep bringing visits for months.', cadence: 'Every project' },
      { id: 'bio-link', title: 'Put a tracked link in every bio', detail: 'Instagram, TikTok and Facebook bios each get their own tracked link, so the Marketing tab shows which one brings inquiries.', cadence: 'Once' },
      { id: 'tag-suppliers', title: 'Tag suppliers and partners', detail: 'Tag the joiner, upholsterer or stone supplier on project posts. They often reshare to their audience.', cadence: 'Every project' },
    ],
  },
  {
    group: 'Convert inquiries',
    intro: 'Speed and clarity win jobs.',
    items: [
      { id: 'reply-hour', title: 'Reply within an hour in working hours', detail: 'Inquiries arrive in the Inquiries tab and by email. Fast replies are the single biggest win.', cadence: 'Weekly' },
      { id: 'wa-business', title: 'Set up WhatsApp Business', detail: 'Free. Add a greeting, quick replies (prices, process, booking link) and labels: New, Visit booked, Quoted, Won, Lost.', cadence: 'Once' },
      { id: 'follow-up', title: 'Follow up every quote twice', detail: 'Day 2: “any questions?”. Day 7: a relevant project photo and a gentle nudge.', cadence: 'Every project' },
      { id: 'first-step', title: 'Make the first step easy', detail: 'Keep the Cal.com booking link everywhere, and use the site banner for a clear offer (e.g. a consultation fee credited to the project).', cadence: 'Once' },
      { id: 'profile-pdf', title: 'Send the company profile', detail: 'Share the company profile PDF with every new lead, contractor and developer.', cadence: 'Every project' },
    ],
  },
  {
    group: 'Reputation',
    intro: 'Reviews and real photos do the selling for you.',
    items: [
      { id: 'reviews', title: 'Ask every client for a Google review at handover', detail: 'Send your direct review link on WhatsApp the day you hand over, while they are happiest.', cadence: 'Every project' },
      { id: 'testimonials', title: 'Add testimonials to the website', detail: 'With the client’s permission, in Content → Testimonials.', cadence: 'Every project' },
      { id: 'photography', title: 'Photograph every finished project well', detail: 'Natural light, tidy styling, wide plus detail shots, and one short vertical video. Upload them in Content → Projects.', cadence: 'Every project' },
    ],
  },
  {
    group: 'Referrals & partnerships',
    intro: 'Most interior work in Nairobi comes through people you already know.',
    items: [
      { id: 'referral', title: 'Thank clients who refer you', detail: 'A simple thank-you (a gift or a credit) for every referral that becomes a project. Mention it at handover.', cadence: 'Once' },
      { id: 'partners', title: 'Partner with architects, agents and developers', detail: 'Real-estate agents, property developers, serviced-apartment and Airbnb hosts, and contractors all meet clients before you do. Send them the company profile.', cadence: 'Monthly' },
      { id: 'newsletter', title: 'Send a short newsletter every quarter', detail: 'New projects, an idea or two, and an offer. Only to people who ticked the sign-up box.', cadence: 'Monthly' },
    ],
  },
  {
    group: 'Measure',
    intro: 'Do more of what works.',
    items: [
      { id: 'monthly-review', title: 'Monthly 15-minute review', detail: 'Check Stats, Visitors and inquiry sources below. Put more time into the channel that brings real inquiries.', cadence: 'Monthly' },
      { id: 'clarity', title: 'Watch a few Clarity recordings', detail: 'See where visitors hesitate on the booking form and fix it.', cadence: 'Monthly' },
    ],
  },
]

/** Channels for the tracked-link builder (utm_source / utm_medium). */
export const channels = [
  { label: 'Instagram bio', source: 'instagram', medium: 'bio' },
  { label: 'Instagram post / story', source: 'instagram', medium: 'social' },
  { label: 'TikTok bio', source: 'tiktok', medium: 'bio' },
  { label: 'Facebook', source: 'facebook', medium: 'social' },
  { label: 'Pinterest', source: 'pinterest', medium: 'social' },
  { label: 'Google Business Profile', source: 'google', medium: 'gbp' },
  { label: 'WhatsApp status / broadcast', source: 'whatsapp', medium: 'message' },
  { label: 'Email newsletter', source: 'newsletter', medium: 'email' },
  { label: 'Houzz', source: 'houzz', medium: 'directory' },
  { label: 'Flyer / QR code', source: 'print', medium: 'qr' },
  { label: 'Company profile PDF', source: 'profile', medium: 'pdf' },
]
