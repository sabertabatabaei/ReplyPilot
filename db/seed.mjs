// ReplyPilot seed — idempotent. Run: npm run db:seed
// Creates the demo auth user, business, voice profile, settings, one mock
// channel account per channel, and 15 sample messages. Safe to re-run:
// everything upserts on stable keys.
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}
const db = createClient(url, serviceKey, { auth: { persistSession: false } });

const DEMO_EMAIL = "demo@replypilot.dev";

async function ensureDemoUser() {
  const { data, error } = await db.auth.admin.listUsers({ perPage: 200 });
  if (error) throw error;
  const existing = data.users.find((u) => u.email === DEMO_EMAIL);
  if (existing) return existing.id;
  const { data: created, error: createErr } = await db.auth.admin.createUser({
    email: DEMO_EMAIL,
    password: randomBytes(24).toString("base64url"), // never used; auth arrives in Step 4
    email_confirm: true,
  });
  if (createErr) throw createErr;
  return created.user.id;
}

async function ensureBusiness(ownerId) {
  const { data: existing, error: selErr } = await db
    .from("businesses")
    .select("id")
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (selErr) throw selErr;
  if (existing) return existing.id;
  const { data, error } = await db
    .from("businesses")
    .insert({ owner_id: ownerId, name: "Bloom Café", plan: "starter" })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

const hoursAgo = (h) => new Date(Date.now() - h * 3600_000).toISOString();

async function main() {
  const userId = await ensureDemoUser();
  const businessId = await ensureBusiness(userId);

  const { error: voiceErr } = await db.from("brand_voice_profiles").upsert(
    {
      business_id: businessId,
      tone_description:
        "Warm, friendly and professional. We speak like a real person, thank customers sincerely, and keep replies short.",
      sample_replies: [
        "Thank you so much for the kind words, Emily! We can't wait to welcome you back this weekend. ☕",
        "We're really sorry to hear about your experience — that's not the standard we hold ourselves to. Please DM us your order number so we can make it right.",
        "Great question! We serve brunch from 9am every Sunday — see you soon!",
      ],
      language: "en",
      signature: "— The team at Bloom Café",
      do_not_say: ["cheap", "guarantee", "no problem"],
    },
    { onConflict: "business_id" },
  );
  if (voiceErr) throw voiceErr;

  const { error: settingsErr } = await db
    .from("settings")
    .upsert(
      { business_id: businessId, auto_send: false, auto_send_min_rating: 4 },
      { onConflict: "business_id" },
    );
  if (settingsErr) throw settingsErr;

  const accounts = {};
  for (const channel of ["google", "instagram", "whatsapp", "telegram"]) {
    const { data, error } = await db
      .from("channel_accounts")
      .upsert(
        {
          business_id: businessId,
          channel,
          external_id: `mock-${channel}-account`,
          status: "connected",
        },
        { onConflict: "business_id,channel,external_id" },
      )
      .select("id")
      .single();
    if (error) throw error;
    accounts[channel] = data.id;
  }

  // 20 messages: 5 each across google reviews, instagram DMs, whatsapp,
  // telegram — varied statuses incl. needs_human, ratings incl. an angry
  // 1-star.
  const M = (channel, type, external_id, author_name, content, opts = {}) => ({
    business_id: businessId,
    channel_account_id: accounts[channel],
    channel,
    type,
    external_id,
    author_name,
    content,
    rating: opts.rating ?? null,
    received_at: opts.receivedAt ?? hoursAgo(24),
    status: opts.status ?? "new",
  });

  const messages = [
    M("google", "review", "g-001", "Emily Carter",
      "Absolutely loved this place! The staff were so welcoming and the coffee was the best I've had in ages. Will definitely be back every weekend.",
      { rating: 5, receivedAt: hoursAgo(1), status: "new" }),
    M("google", "review", "g-002", "Marcus Bell",
      "Waited 40 minutes for a table even though it was half empty. When the food finally came it was cold. Really disappointing for the price.",
      { rating: 1, receivedAt: hoursAgo(3), status: "needs_human" }),
    M("google", "review", "g-003", "Priya Nair",
      "Good food and nice atmosphere, but the service was a little slow during lunch. Would still recommend for a relaxed dinner.",
      { rating: 4, receivedAt: hoursAgo(21), status: "drafted" }),
    M("google", "review", "g-004", "Laura Mendez",
      "Five stars for the desserts alone. The tiramisu is a work of art. Cosy spot, perfect for date night.",
      { rating: 5, receivedAt: hoursAgo(46), status: "sent" }),
    M("google", "review", "g-005", "James O'Connor",
      "Solid neighbourhood spot. Nothing fancy but consistent and friendly. The house burger is a reliable go-to.",
      { rating: 4, receivedAt: hoursAgo(110), status: "sent" }),

    M("instagram", "dm", "ig-001", "sophie.travels",
      "Hi! Do you take reservations for groups of 8 on a Friday night? And are you dog friendly? 🐶",
      { receivedAt: hoursAgo(14), status: "new" }),
    M("instagram", "dm", "ig-002", "the_hungry_dev",
      "Your new brunch menu looks incredible 😍 what time do you start serving on Sundays?",
      { receivedAt: hoursAgo(26), status: "approved" }),
    M("instagram", "dm", "ig-003", "fitness.with.kate",
      "Do you have any vegan or gluten free options? Trying to plan a team lunch for 12 people next week.",
      { receivedAt: hoursAgo(66), status: "new" }),
    M("instagram", "dm", "ig-004", "marco.eats",
      "Hey! I posted a story from your café yesterday and tagged you — feel free to reshare 🙌",
      { receivedAt: hoursAgo(30), status: "ignored" }),
    M("instagram", "dm", "ig-005", "wanderlust_jenna",
      "Are you open on public holidays? Planning to visit next Monday around noon.",
      { receivedAt: hoursAgo(5), status: "new" }),

    M("whatsapp", "dm", "wa-001", "+1 (415) 555-0182",
      "Hey, I ordered a birthday cake for pickup Saturday at 2pm under the name Dan. Just confirming it's all set?",
      { receivedAt: hoursAgo(17), status: "drafted" }),
    M("whatsapp", "dm", "wa-002", "+44 7700 900321",
      "Thanks so much for sorting out the catering yesterday — everyone at the office was raving about it! 🙌",
      { receivedAt: hoursAgo(40), status: "sent" }),
    M("whatsapp", "dm", "wa-003", "+61 400 123 456",
      "Is the parking behind the building free for customers, or do I need to pay at the meter?",
      { receivedAt: hoursAgo(90), status: "ignored" }),
    M("whatsapp", "dm", "wa-004", "+49 151 23456789",
      "Hi, I think I left a blue scarf at table 6 this afternoon. Did anyone find it?",
      { receivedAt: hoursAgo(7), status: "new" }),
    M("whatsapp", "dm", "wa-005", "+33 6 12 34 56 78",
      "Bonjour! Do you have a menu in French, or at least vegetarian options clearly marked? Visiting Paris group of 5 next Tuesday.",
      { receivedAt: hoursAgo(2), status: "new" }),

    M("telegram", "dm", "tg-001", "Dana K.",
      "Hey! Saw your post about the new espresso blend — do you sell bags of the beans to take home, or is it drink-only?",
      { receivedAt: hoursAgo(4), status: "new" }),
    M("telegram", "dm", "tg-002", "@arman_r",
      "Is it possible to book the back room for a small birthday get-together, around 10 people? Looking at next Saturday evening.",
      { receivedAt: hoursAgo(19), status: "drafted" }),
    M("telegram", "dm", "tg-003", "Nora Lindqvist",
      "Thank you for squeezing us in without a reservation last night, the staff were amazing with our kids 🙏",
      { receivedAt: hoursAgo(52), status: "sent" }),
    M("telegram", "dm", "tg-004", "@yusuf.k",
      "This is the third time my order has been missing an item when I pick it up. Really not happy — can someone actually look into this?",
      { receivedAt: hoursAgo(6), status: "needs_human" }),
    M("telegram", "dm", "tg-005", "Chiara B.",
      "Quick one — are you cash-only or do you take cards too? Coming by this afternoon.",
      { receivedAt: hoursAgo(1), status: "approved" }),
  ];

  const { error: msgErr } = await db
    .from("messages")
    .upsert(messages, { onConflict: "channel_account_id,external_id" });
  if (msgErr) throw msgErr;

  console.log(`Seed OK — business ${businessId}`);
  console.log(`  user: ${DEMO_EMAIL}`);
  console.log(`  channel accounts: ${Object.keys(accounts).join(", ")}`);
  console.log(`  messages: ${messages.length} upserted`);
}

main().catch((e) => {
  console.error("Seed failed:", e.message ?? e);
  process.exit(1);
});
