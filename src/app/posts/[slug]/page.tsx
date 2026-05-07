import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";

import { createClient } from "@/lib/supabase/server";
import { CommentForm } from "@/components/posts/comment-form";
import { RealtimeComments } from "@/components/posts/realtime-comments";
import { LikeButton } from "@/components/posts/like-button";
import type { Comment } from "@/types/database";
import type { Profile } from "@/types/database";

export const dynamic = "force-dynamic";

interface PostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: posts } = await supabase
    .from("posts")
    .select("title, excerpt")
    .eq("slug", slug)
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(1);

  const post = posts?.[0] ?? null;

  return {
    title: post?.title || "Bài viết",
    description: post?.excerpt || "",
  };
}

export default async function PostPage({ params }: PostPageProps) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: posts, error } = await supabase
    .from("posts")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(1);

  const post = posts?.[0] ?? null;

  if (error || !post) {
    notFound();
  }

  let profile: Pick<Profile, "display_name" | "avatar_url"> | null = null;
  const { data: profileData } = await supabase
    .from("profiles")
    .select("display_name, avatar_url")
    .eq("id", post.author_id)
    .maybeSingle();
  profile = profileData;

  const { data: commentsData, error: commentsError } = await supabase
    .from("comments")
    .select("*")
    .eq("post_id", post.id)
    .order("created_at", { ascending: true });

  if (commentsError) {
    console.error("Error fetching comments:", commentsError);
  }

  const comments = (commentsData ?? []) as Comment[];
  const commentAuthorIds = Array.from(
    new Set(comments.map((c) => c.author_id).filter(Boolean)),
  );

  const commentProfileById: Record<
    string,
    Pick<Profile, "display_name" | "avatar_url">
  > = {};

  if (commentAuthorIds.length > 0) {
    const { data: commentProfiles, error: commentProfilesError } =
      await supabase
        .from("profiles")
        .select("id, display_name, avatar_url")
        .in("id", commentAuthorIds);

    if (commentProfilesError) {
      console.error("Error fetching comment profiles:", commentProfilesError);
    }

    (commentProfiles ?? []).forEach((p) => {
      commentProfileById[p.id] = {
        display_name: p.display_name,
        avatar_url: p.avatar_url,
      };
    });
  }

  const commentsWithProfile = comments.map((c) => ({
    ...c,
    profile: commentProfileById[c.author_id] ?? null,
  }));

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { count: likeCount, error: likeCountError } = await supabase
    .from("likes")
    .select("*", { count: "exact", head: true })
    .eq("post_id", post.id);

  if (likeCountError) {
    console.error("Error fetching like count:", likeCountError);
  }

  let likedByMe = false;
  if (user) {
    const { data: myLike, error: myLikeError } = await supabase
      .from("likes")
      .select("post_id")
      .eq("post_id", post.id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (myLikeError) {
      console.error("Error fetching my like:", myLikeError);
    }

    likedByMe = !!myLike;
  }

  return (
    <main className="max-w-3xl mx-auto px-4 py-8">
      <article>
        <header className="mb-8">
          <h1 className="text-4xl font-bold mb-4">{post.title}</h1>

          <div className="flex items-center gap-4 text-gray-500">
            <span>Bởi {profile?.display_name || "Ẩn danh"}</span>
            <span>•</span>
            <time>
              {post.published_at
                ? new Date(post.published_at).toLocaleDateString("vi-VN", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })
                : ""}
            </time>
          </div>

          <div className="mt-4">
            {user ? (
              <LikeButton
                postId={post.id}
                initialCount={likeCount ?? 0}
                initialLiked={likedByMe}
              />
            ) : (
              <p className="text-sm text-gray-500">
                {(likeCount ?? 0) === 0
                  ? "Chưa có lượt thích."
                  : `${likeCount ?? 0} lượt thích.`}{" "}
                <a href="/login" className="text-blue-600 hover:text-blue-500">
                  Đăng nhập
                </a>{" "}
                để thả like.
              </p>
            )}
          </div>
        </header>

        <div className="space-y-4">
          {post.content ? (
            <ReactMarkdown
              components={{
                p: ({ children }) => (
                  <p className="text-gray-800 leading-7">{children}</p>
                ),
                img: ({ ...props }) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    {...props}
                    alt={props.alt ?? ""}
                    className="max-w-full rounded-md border border-gray-200"
                  />
                ),
              }}
            >
              {post.content}
            </ReactMarkdown>
          ) : null}
        </div>
      </article>

      <section className="border-t pt-8">
        <h2 className="text-2xl font-bold mb-6">
          Bình luận ({commentsWithProfile.length})
        </h2>

        {user ? (
          <div className="mb-8">
            <CommentForm postId={post.id} />
          </div>
        ) : (
          <p className="text-gray-500 mb-8">
            <a href="/login" className="text-blue-600 hover:text-blue-500">
              Đăng nhập
            </a>{" "}
            để bình luận.
          </p>
        )}

        <RealtimeComments
          postId={post.id}
          initialComments={commentsWithProfile}
        />
      </section>
    </main>
  );
}
