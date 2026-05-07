import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");

  if (!url || !anonKey) {
    const redirectUrl = new URL("/", request.url);
    redirectUrl.searchParams.set(
      "message",
      "Thiếu cấu hình Supabase trong .env.local",
    );
    return NextResponse.redirect(redirectUrl);
  }

  if (!code) {
    const redirectUrl = new URL("/login", request.url);
    redirectUrl.searchParams.set("message", "Thiếu code xác thực.");
    return NextResponse.redirect(redirectUrl);
  }

  let response = NextResponse.redirect(new URL("/dashboard", request.url));

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    const redirectUrl = new URL("/login", request.url);
    redirectUrl.searchParams.set("message", error.message);
    response = NextResponse.redirect(redirectUrl);
  }

  return response;
}
