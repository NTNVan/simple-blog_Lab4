import Link from "next/link";

import { logout } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/server";

export async function Header() {
  let session = null;

  try {
    const supabase = await createClient();
    const {
      data: { session: currentSession },
    } = await supabase.auth.getSession();
    session = currentSession;
  } catch {
    // If env is missing, keep header minimal.
  }

  return (
    <header className="border-b bg-white">
      <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
        <Link href="/" className="text-xl font-bold">
          Simple Blog
        </Link>

        <nav className="flex items-center gap-4">
          <Link href="/" className="text-gray-700 hover:text-black">
            Trang chủ
          </Link>
          {session ? (
            <>
              <Link
                href="/dashboard"
                className="text-gray-700 hover:text-black"
              >
                Dashboard
              </Link>
              <form action={logout}>
                <button
                  type="submit"
                  className="text-sm px-3 py-2 rounded-md border border-gray-300 hover:bg-gray-50"
                >
                  Đăng xuất
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="text-gray-700 hover:text-black">
                Đăng nhập
              </Link>
              <Link
                href="/register"
                className="text-sm px-3 py-2 rounded-md bg-blue-600 text-white hover:bg-blue-700"
              >
                Đăng ký
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
