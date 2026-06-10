import { NextRequest, NextResponse } from 'next/server';
import { getEstate, saveEstate } from '@/lib/db';

// GET /api/estate
export async function GET() {
  try {
    const estate = await getEstate();
    return NextResponse.json(estate);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// PUT /api/estate
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    await saveEstate(body);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
