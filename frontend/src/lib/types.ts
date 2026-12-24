export type Relation = 'self' | 'connected' | 'sent' | 'incoming' | 'none'
type Person = { id: string; name: string; username: string | null; image: string | null }
export type MemberCard = Person & { username: string; headline: string; location: string; skills: string[]; interests: string[]; why: string; score: number; relation: Relation; connectionId: string | null; note: string; mutual: number }
export type FeedPost = {
  id: string; authorId: string; type: string; body: string; link: string; createdAt: string; editedAt: string | null; author: Person
  images: { id: string; url: string }[]; comments: { id: string; authorId: string; body: string; createdAt: string; editedAt: string | null; author: Person }[]
  _count: { likes: number; comments: number }; liked: boolean; saved: boolean; mine: boolean; sharedPostId: string | null; shared: { id: string; body: string; author: Person } | null
}
