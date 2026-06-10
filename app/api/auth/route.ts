import { NextRequest, NextResponse } from 'next/server';

const VALID_USERS: Record<string, string> = {
  admin: 'Authenticated@2026',
};

export async function POST(req: NextRequest) {
  const { username, password } = await req.json();

  if (!username || !password) {
    return NextResponse.json({ error: 'Username and password required.' }, { status: 400 });
  }

  if (VALID_USERS[username] === password) {
    const response = NextResponse.json({ success: true, username });
    // Set a simple auth cookie — 24 hour expiry
    response.cookies.set('pdq_token', btoa(`${username}:${Date.now()}`), {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      maxAge: 86400,
      path: '/',
    });
    return response;
  }

  return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
}
