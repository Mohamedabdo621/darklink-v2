// DARKLINK v2 — حذف الحساب نهائيًا (Edge Function)
// يتحقق من هوية الطالب من الـ JWT ثم يحذف مستخدم Auth بالخدمة،
// فيتسلسل الحذف إلى باقي الصفوف (ON DELETE CASCADE).
// قبل حذف المستخدم: يجمع كل مسارات ملفاته من قاعدة البيانات
// (الصورة الشخصية / رسايل الشات / البوستات / الستوري / مجتمع)
// ويمسحها من الـ Storage — وإلا الملفات دي كانت بتفضل يتيمة.
// فشل مسح ملف مش بيوقف حذف الحساب (بيتسجّل في اللوج بس).
// v2: لا محافظ ولا هدايا ولا هوية مجهولة ولا طلبات دفع —
// الـ buckets هي: avatars, post-media, stories, community-media,
// message-media, voice-messages فقط.
import { createClient } from "jsr:@supabase/supabase-js@2";

const BUCKETS = [
  "avatars",
  "post-media",
  "stories",
  "community-media",
  "message-media",
  "voice-messages",
] as const;

type AdminClient = ReturnType<typeof createClient>;

/** كل مسارات ملفات المستخدم، مجمّعة بالـ bucket — من صفوف قاعدة
 *  البيانات (المسارات مخزّنة فيها)، زائد قائمة مجلد المستخدم في
 *  كل bucket (ملفاته هناك دايمًا تحت <user_id>/...).
 *  أي جدول غير موجود يُتجاهل بهدوء (يرجع بيانات فاضية). */
async function collectUserFilePaths(
  admin: AdminClient,
  userId: string,
): Promise<Record<string, string[]>> {
  const paths: Record<string, string[]> = {};
  for (const b of BUCKETS) paths[b] = [];
  const add = (bucket: string, p: string | null | undefined) => {
    if (p) paths[bucket].push(p);
  };

  // الصورة الشخصية: avatars (المسار مخزّن في profiles)
  const { data: profile } = await admin
    .from("profiles")
    .select("avatar_url")
    .eq("id", userId)
    .maybeSingle();
  add("avatars", (profile as { avatar_url?: string } | null)?.avatar_url);

  // رسايل الشات: media_path (صور/فيديو -> message-media، صوت ->
  // voice-messages) + thumbnail_path (غلاف الفيديو -> message-media)
  const { data: msgs } = await admin
    .from("messages")
    .select("type, media_path, thumbnail_path")
    .eq("sender_id", userId);
  for (const m of (msgs ?? []) as {
    type: string;
    media_path: string | null;
    thumbnail_path: string | null;
  }[]) {
    if (m.type === "voice") add("voice-messages", m.media_path);
    else add("message-media", m.media_path);
    add("message-media", m.thumbnail_path);
  }

  // البوستات: الوسائط في post_media (v2: posts نفسه بلا media_path).
  const { data: ownPosts } = await admin
    .from("posts")
    .select("id")
    .eq("author_id", userId);
  const postIds = (ownPosts ?? []).map((p) => (p as { id: string }).id);
  if (postIds.length > 0) {
    const { data: media } = await admin
      .from("post_media")
      .select("path")
      .in("post_id", postIds);
    for (const m of (media ?? []) as { path: string | null }[]) {
      add("post-media", m.path);
    }
  }

  // الستوري: stories (v2: عمود المؤلف author_id)
  const { data: stories } = await admin
    .from("stories")
    .select("media_path")
    .eq("author_id", userId);
  for (const s of (stories ?? []) as { media_path: string | null }[]) {
    add("stories", s.media_path);
  }

  // بوستات المجتمع: community-media (لو الجدول موجود في v2)
  const { data: communityPosts } = await admin
    .from("community_posts")
    .select("media_path")
    .eq("author_id", userId);
  for (const p of (communityPosts ?? []) as {
    media_path: string | null;
  }[]) {
    add("community-media", p.media_path);
  }

  // حزام أمان: أي ملف لسه في مجلد المستخدم في أي bucket
  // (المسار هناك دايمًا <user_id>/...).
  for (const bucket of BUCKETS) {
    const { data: listed } = await admin.storage
      .from(bucket)
      .list(userId, { limit: 1000 });
    for (const f of listed ?? []) {
      add(bucket, `${userId}/${f.name}`);
    }
  }

  // إزالة التكرار
  for (const b of BUCKETS) paths[b] = [...new Set(paths[b])];
  return paths;
}

/** مسح ملفات المستخدم من كل الـ buckets — فشل bucket مش بيوقف الباقي. */
async function deleteUserFiles(
  admin: AdminClient,
  userId: string,
): Promise<void> {
  const paths = await collectUserFilePaths(admin, userId);
  await Promise.allSettled(
    (Object.keys(paths) as (typeof BUCKETS)[number][]).map(async (bucket) => {
      const list = paths[bucket];
      if (!list.length) return;
      // remove بيقبل مصفوفة — بنقسّم على دفعات 100.
      for (let i = 0; i < list.length; i += 100) {
        const { error } = await admin.storage
          .from(bucket)
          .remove(list.slice(i, i + 100));
        if (error) {
          console.error(
            `[delete-account] storage remove failed bucket=${bucket}: ${error.message}`,
          );
        }
      }
    }),
  );
}

Deno.serve(async (req) => {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return new Response(JSON.stringify({ error: "missing auth" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ??
    Deno.env.get("DARKLINK_PUBLISHABLE_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userErr } = await userClient.auth.getUser();
  if (userErr || !user) {
    return new Response(JSON.stringify({ error: "invalid user" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const admin = createClient(url, service);

  // 1) مسح ملفات التخزين الأول — المسارات بتتجمع من صفوف قاعدة
  // البيانات، ولو حذفنا المستخدم الأول الـ CASCADE كان هيمسح الصفوف
  // دي قبل ما نعرف المسارات. أي فشل هنا مش بيوقف حذف الحساب.
  try {
    await deleteUserFiles(admin, user.id);
  } catch (e) {
    console.error(`[delete-account] storage cleanup failed: ${String(e)}`);
  }

  // 2) حذف مستخدم Auth — الـ CASCADE بيمسح باقي الصفوف.
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
  });
});
