"use client";

import { useEffect, useMemo, useState } from "react";

import { createClient } from "@/lib/supabase/client";
import type { Comment, Profile } from "@/types/database";

import { CommentList } from "./comment-list";

type CommentWithProfile = Comment & {
  profile?: Pick<Profile, "display_name" | "avatar_url"> | null;
};

interface RealtimeCommentsProps {
  postId: string;
  initialComments: CommentWithProfile[];
}

export function RealtimeComments({
  postId,
  initialComments,
}: RealtimeCommentsProps) {
  const supabase = useMemo(() => createClient(), []);
  const [comments, setComments] = useState<CommentWithProfile[]>(
    () => initialComments,
  );

  useEffect(() => {
    const channel = supabase
      .channel(`comments:${postId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "comments",
          filter: `post_id=eq.${postId}`,
        },
        async (payload) => {
          const newComment = payload.new as Comment;

          const { data: profile } = await supabase
            .from("profiles")
            .select("display_name, avatar_url")
            .eq("id", newComment.author_id)
            .maybeSingle();

          setComments((prev) => {
            if (prev.some((c) => c.id === newComment.id)) return prev;
            const next = [...prev, { ...newComment, profile }];
            next.sort(
              (a, b) =>
                new Date(a.created_at).getTime() -
                new Date(b.created_at).getTime(),
            );
            return next;
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [postId, supabase]);

  return <CommentList comments={comments} />;
}
