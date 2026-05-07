import Link from "next/link";

import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-4">Simple Blog</h1>
        <p className="text-gray-600">
          Chưa cấu hình Supabase. Hãy cập nhật file <code>.env.local</code> với
          <code>NEXT_PUBLIC_SUPABASE_URL</code> và
          <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, sau đó restart
          <code>npm run dev</code>.
        </p>
      </main>
    );
  }

  const supabase = await createClient();

  const { data: posts, error } = await supabase
    .from("posts")
    .select("*")
    .eq("status", "published")
    .order("published_at", { ascending: false });

  if (error) {
    console.error("Error fetching posts:", error);
  }

  const authorIds = posts
    ? Array.from(
        new Set(
          posts
            .map((p) => p.author_id as string | null | undefined)
            .filter((id): id is string => !!id),
        ),
      )
    : [];

  const profileById: Record<
    string,
    Pick<Profile, "display_name" | "avatar_url">
  > = {};

  if (authorIds.length > 0) {
    const { data: profiles, error: profilesError } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url")
      .in("id", authorIds);

    if (profilesError) {
      console.error("Error fetching profiles:", profilesError);
    }

    (profiles ?? []).forEach((p) => {
      profileById[p.id] = {
        display_name: p.display_name,
        avatar_url: p.avatar_url,
      };
    });
  }

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-8">Bài viết mới nhất</h1>

      {posts && posts.length > 0 ? (
        <div className="space-y-6">
          {posts.map((post) => {
            const profile = profileById[post.author_id as string];

            return (
              <article
                key={post.id}
                className="bg-white p-6 rounded-lg shadow border border-gray-200"
              >
                <Link href={`/posts/${post.slug}`}>
                  <h2 className="text-2xl font-semibold hover:text-blue-600 transition-colors">
                    {post.title}
                  </h2>
                </Link>

                {post.excerpt && (
                  <p className="text-gray-600 mt-2">{post.excerpt}</p>
                )}

                <div className="flex items-center gap-4 mt-4 text-sm text-gray-500">
                  <span>Bởi {profile?.display_name || "Ẩn danh"}</span>
                  <span>•</span>
                  <span>
                    {post.published_at
                      ? new Date(post.published_at).toLocaleDateString("vi-VN")
                      : "Chưa xuất bản"}
                  </span>
                </div>

                <Link
                  href={`/posts/${post.slug}`}
                  className="inline-block mt-4 text-blue-600 hover:text-blue-500"
                >
                  Đọc tiếp →
                </Link>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <p className="text-gray-500">Chưa có bài viết nào.</p>
        </div>
      )}
    </main>
  );
}
