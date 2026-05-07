import Link from "next/link";

import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>;
}

type SearchPostResult = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  published_at: string | null;
  rank: number;
};

function escapeRegExp(input: string) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildTerms(query: string) {
  return query
    .trim()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 8);
}

function highlightText(text: string, query: string) {
  const terms = buildTerms(query);
  if (!text || terms.length === 0) return text;

  const pattern = new RegExp(`(${terms.map(escapeRegExp).join("|")})`, "gi");
  const parts = text.split(pattern);

  return parts.map((part, i) => {
    const isMatch = terms.some((t) => part.toLowerCase() === t.toLowerCase());

    return isMatch ? (
      <mark key={i} className="bg-yellow-100 text-yellow-900 px-0.5 rounded-sm">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    );
  });
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q } = await searchParams;
  const query = (q ?? "").trim();

  const supabase = await createClient();

  let results: SearchPostResult[] = [];
  let errorMessage: string | null = null;

  if (query.length > 0) {
    const { data, error } = await supabase.rpc("search_posts", { q: query });

    if (error) {
      errorMessage = error.message;
    } else {
      results = (data ?? []) as SearchPostResult[];
    }
  }

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-6">Tìm kiếm bài viết</h1>

      <form action="/search" method="get" className="flex gap-2 mb-6">
        <input
          name="q"
          type="text"
          defaultValue={query}
          placeholder="Nhập từ khóa..."
          className="flex-1 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
        />
        <button
          type="submit"
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          Tìm
        </button>
      </form>

      {query.length === 0 ? (
        <p className="text-gray-600">
          Nhập từ khóa để tìm kiếm bài viết đã xuất bản.
        </p>
      ) : errorMessage ? (
        <div className="bg-red-50 text-red-600 p-3 rounded-md text-sm">
          Lỗi tìm kiếm: {errorMessage}
        </div>
      ) : results.length === 0 ? (
        <p className="text-gray-600">Không tìm thấy kết quả cho “{query}”.</p>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-gray-500">
            Tìm thấy {results.length} kết quả cho “{query}”
          </p>

          {results.map((post) => (
            <article
              key={post.id}
              className="bg-white p-4 rounded-lg shadow border border-gray-200"
            >
              <Link href={`/posts/${post.slug}`} className="block">
                <h2 className="text-xl font-semibold hover:text-blue-600 transition-colors">
                  {highlightText(post.title, query)}
                </h2>
              </Link>

              {post.excerpt ? (
                <p className="text-gray-700 mt-2">
                  {highlightText(post.excerpt, query)}
                </p>
              ) : null}

              <div className="mt-3 text-xs text-gray-500">
                {post.published_at
                  ? new Date(post.published_at).toLocaleDateString("vi-VN")
                  : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
