"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";
import type { Post, PostStatus } from "@/types/database";

interface PostFormProps {
  post?: Post;
}

function slugify(input: string) {
  const base = input
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  if (base.length > 0) return base;
  return `post-${Date.now().toString(36)}`;
}

export function PostForm({ post }: PostFormProps) {
  const router = useRouter();
  const supabase = createClient();

  const isEditing = !!post;

  const [title, setTitle] = useState(post?.title || "");
  const [content, setContent] = useState(post?.content || "");
  const [excerpt, setExcerpt] = useState(post?.excerpt || "");
  const [status, setStatus] = useState<PostStatus>(post?.status || "draft");

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleUploadImage = async () => {
    setUploadError(null);
    setUploadedImageUrl(null);

    if (!selectedImage) {
      setUploadError("Vui lòng chọn một ảnh để upload");
      return;
    }

    setUploadingImage(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setUploadError("Bạn cần đăng nhập để upload ảnh");
        return;
      }

      const fileExt = selectedImage.name.split(".").pop() || "png";
      const safeExt = fileExt.toLowerCase().replace(/[^a-z0-9]/g, "");
      const fileName = `${Date.now().toString(36)}.${safeExt || "png"}`;
      const filePath = `${user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("post-images")
        .upload(filePath, selectedImage, {
          contentType: selectedImage.type,
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from("post-images")
        .getPublicUrl(filePath);
      const publicUrl = data.publicUrl;

      setUploadedImageUrl(publicUrl);
      setSelectedImage(null);

      // Auto insert into content as Markdown image
      const snippet = `\n\n![image](${publicUrl})\n`;
      setContent((prev) => `${prev || ""}${snippet}`.trimStart());
    } catch (err: unknown) {
      if (err instanceof Error) {
        setUploadError(err.message);
      } else {
        setUploadError("Upload thất bại. Vui lòng thử lại.");
      }
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError("Bạn cần đăng nhập để thực hiện thao tác này");
        return;
      }

      const desiredSlug = slugify(title);
      const currentSlug = post?.slug;
      const slug = isEditing
        ? currentSlug && currentSlug.length > 0
          ? currentSlug
          : desiredSlug
        : desiredSlug;

      const postData = {
        title,
        slug,
        content,
        excerpt,
        status,
        author_id: user.id,
        published_at: status === "published" ? new Date().toISOString() : null,
      };

      if (isEditing) {
        const { error } = await supabase
          .from("posts")
          .update(postData)
          .eq("id", post.id);

        if (error) throw error;
      } else {
        // Ensure slug is not duplicated (common when multiple posts share titles)
        let insertError: unknown = null;
        for (let attempt = 0; attempt < 3; attempt++) {
          const attemptSlug =
            attempt === 0
              ? postData.slug
              : `${postData.slug}-${Date.now().toString(36).slice(-4)}`;

          const { error } = await supabase
            .from("posts")
            .insert({ ...postData, slug: attemptSlug });

          if (!error) {
            insertError = null;
            break;
          }

          // Postgres unique_violation is usually 23505
          const errorCode = (error as { code?: string } | null)?.code;
          if (errorCode !== "23505") {
            insertError = error;
            break;
          }

          insertError = error;
        }

        if (insertError) throw insertError;
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Có lỗi xảy ra. Vui lòng thử lại.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="bg-red-50 text-red-500 p-3 rounded-md text-sm">
          {error}
        </div>
      )}

      <div>
        <label
          htmlFor="title"
          className="block text-sm font-medium text-gray-700"
        >
          Tiêu đề <span className="text-red-500">*</span>
        </label>
        <input
          id="title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          placeholder="Nhập tiêu đề bài viết"
        />
      </div>

      <div>
        <label
          htmlFor="excerpt"
          className="block text-sm font-medium text-gray-700"
        >
          Tóm tắt
        </label>
        <input
          id="excerpt"
          type="text"
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          placeholder="Mô tả ngắn về bài viết (hiển thị trong danh sách)"
        />
      </div>

      <div>
        <label
          htmlFor="content"
          className="block text-sm font-medium text-gray-700"
        >
          Nội dung
        </label>

        <div className="mt-2 mb-3 space-y-2">
          <div className="flex items-center gap-3">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setSelectedImage(e.target.files?.[0] ?? null)}
              className="block w-full text-sm"
            />
            <button
              type="button"
              onClick={handleUploadImage}
              disabled={uploadingImage}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm hover:bg-gray-50 disabled:opacity-50"
            >
              {uploadingImage ? "Đang upload..." : "Upload ảnh"}
            </button>
          </div>

          {uploadError && <p className="text-sm text-red-500">{uploadError}</p>}
          {uploadedImageUrl && (
            <p className="text-sm text-gray-600 break-all">
              Đã upload: {uploadedImageUrl}
            </p>
          )}

          <p className="text-xs text-gray-500">
            Ảnh sẽ được upload lên Supabase Storage và tự chèn vào nội dung dưới
            dạng Markdown.
          </p>
        </div>

        <textarea
          id="content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={15}
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 font-mono"
          placeholder="Viết nội dung bài viết của bạn..."
        />
        <p className="mt-1 text-xs text-gray-500">Hỗ trợ Markdown</p>
      </div>

      <div>
        <label
          htmlFor="status"
          className="block text-sm font-medium text-gray-700"
        >
          Trạng thái
        </label>
        <select
          id="status"
          value={status}
          onChange={(e) => setStatus(e.target.value as PostStatus)}
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
        >
          <option value="draft">Bản nháp</option>
          <option value="published">Xuất bản</option>
        </select>
      </div>

      <div className="flex justify-end gap-4">
        <button
          type="button"
          onClick={() => router.back()}
          className="px-4 py-2 text-gray-700 hover:text-gray-900"
        >
          Hủy
        </button>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? "Đang lưu..." : isEditing ? "Cập nhật" : "Tạo bài viết"}
        </button>
      </div>
    </form>
  );
}
