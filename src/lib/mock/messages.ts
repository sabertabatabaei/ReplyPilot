import type { Message } from "@/lib/types";

// Hardcoded sample inbox for Step 1 (no DB yet).
// Mix of Google reviews (with star ratings), Instagram DMs and WhatsApp messages,
// across varied statuses. Timestamps are relative to a fixed "now" so the demo
// looks realistic.

export const mockMessages: Message[] = [
  {
    id: "msg_001",
    channel: "google",
    type: "review",
    authorName: "Emily Carter",
    content:
      "Absolutely loved this place! The staff were so welcoming and the coffee was the best I've had in ages. Will definitely be back every weekend.",
    rating: 5,
    receivedAt: "2026-07-12T09:14:00Z",
    status: "new",
  },
  {
    id: "msg_002",
    channel: "google",
    type: "review",
    authorName: "Marcus Bell",
    content:
      "Waited 40 minutes for a table even though it was half empty. When the food finally came it was cold. Really disappointing for the price.",
    rating: 1,
    receivedAt: "2026-07-12T08:02:00Z",
    status: "new",
  },
  {
    id: "msg_003",
    channel: "instagram",
    type: "dm",
    authorName: "sophie.travels",
    content:
      "Hi! Do you take reservations for groups of 8 on a Friday night? And are you dog friendly? 🐶",
    receivedAt: "2026-07-11T19:47:00Z",
    status: "new",
  },
  {
    id: "msg_004",
    channel: "whatsapp",
    type: "dm",
    authorName: "+1 (415) 555-0182",
    content:
      "Hey, I ordered a birthday cake for pickup Saturday at 2pm under the name Dan. Just confirming it's all set?",
    receivedAt: "2026-07-11T16:30:00Z",
    status: "drafted",
  },
  {
    id: "msg_005",
    channel: "google",
    type: "review",
    authorName: "Priya Nair",
    content:
      "Good food and nice atmosphere, but the service was a little slow during lunch. Would still recommend for a relaxed dinner.",
    rating: 4,
    receivedAt: "2026-07-11T13:05:00Z",
    status: "drafted",
  },
  {
    id: "msg_006",
    channel: "instagram",
    type: "dm",
    authorName: "the_hungry_dev",
    content:
      "Your new brunch menu looks incredible 😍 what time do you start serving on Sundays?",
    receivedAt: "2026-07-11T10:22:00Z",
    status: "approved",
  },
  {
    id: "msg_007",
    channel: "google",
    type: "review",
    authorName: "Tom Whitaker",
    content:
      "Charged me twice on my card and nobody has responded to my emails for a week. Extremely frustrated and considering a chargeback.",
    rating: 2,
    receivedAt: "2026-07-10T21:40:00Z",
    status: "new",
  },
  {
    id: "msg_008",
    channel: "whatsapp",
    type: "dm",
    authorName: "+44 7700 900321",
    content:
      "Thanks so much for sorting out the catering yesterday — everyone at the office was raving about it! 🙌",
    receivedAt: "2026-07-10T15:12:00Z",
    status: "sent",
  },
  {
    id: "msg_009",
    channel: "google",
    type: "review",
    authorName: "Laura Mendez",
    content:
      "Five stars for the desserts alone. The tiramisu is a work of art. Cosy spot, perfect for date night.",
    rating: 5,
    receivedAt: "2026-07-10T11:58:00Z",
    status: "sent",
  },
  {
    id: "msg_010",
    channel: "instagram",
    type: "dm",
    authorName: "fitness.with.kate",
    content:
      "Do you have any vegan or gluten free options? Trying to plan a team lunch for 12 people next week.",
    receivedAt: "2026-07-09T18:03:00Z",
    status: "new",
  },
  {
    id: "msg_011",
    channel: "whatsapp",
    type: "dm",
    authorName: "+61 400 123 456",
    content:
      "Is the parking behind the building free for customers, or do I need to pay at the meter?",
    receivedAt: "2026-07-09T14:20:00Z",
    status: "ignored",
  },
  {
    id: "msg_012",
    channel: "google",
    type: "review",
    authorName: "James O'Connor",
    content:
      "Solid neighbourhood spot. Nothing fancy but consistent and friendly. The house burger is a reliable go-to.",
    rating: 4,
    receivedAt: "2026-07-08T20:11:00Z",
    status: "sent",
  },
];

export function getMessageById(id: string): Message | undefined {
  return mockMessages.find((m) => m.id === id);
}
