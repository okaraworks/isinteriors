/** Short studio clips (muted, compressed MP4 in /public/videos, each with a poster frame). */
export interface StudioVideo {
  slug: string
  title: string
  caption: string
}

export const studioVideos: StudioVideo[] = [
  { slug: 'renovation-before-after', title: 'Before & after', caption: 'An unfinished shell turned into a living, dining and games room' },
  { slug: 'bedroom', title: 'Bedroom', caption: 'Arched, backlit headboard wall with a palm mural and pendant lights' },
  { slug: 'media-wall', title: 'Media wall', caption: 'Walnut-panelled TV wall with a floating lit console' },
  { slug: 'kitchen', title: 'Kitchen', caption: 'Handleless grey kitchen with black built-in appliances and under-cabinet lighting' },
  { slug: 'living-dining', title: 'Living & dining', caption: 'Soft seating, display shelving and a sculptural pendant over the dining table' },
]
