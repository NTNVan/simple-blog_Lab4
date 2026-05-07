import { notFound, redirect } from "next/navigation";

import { PostForm } from "@/components/dashboard/post-form";
import { createClient } from "@/lib/supabase/server";
import type { Post } from "@/types/database";

export const dynamic = "force-dynamic";

interface EditPostPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditPostPage({ params }: EditPostPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: post, error } = await supabase
    .from("posts")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-4">
          Không thể mở trang chỉnh sửa
        </h1>
        <p className="text-gray-600 mb-4">
          Supabase trả về lỗi khi tải bài viết. Thường do thiếu policy RLS hoặc
          cấu trúc bảng chưa đúng.
        </p>
        <pre className="bg-gray-900 text-gray-100 p-4 rounded-md text-sm overflow-auto">
          {error.message}
        </pre>
      </main>
    );
  }

  if (!post) {
    notFound();
  }

  if (post.author_id !== user.id) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-2">Không có quyền</h1>
        <p className="text-gray-600">Bạn không thể chỉnh sửa bài viết này.</p>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-8">Chỉnh sửa bài viết</h1>
      <PostForm post={post as Post} />
    </main>
  );
}
