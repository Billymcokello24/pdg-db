import { NextRequest, NextResponse } from 'next/server';
import { getAllMerchants, createMerchant, bulkImport } from '@/lib/db';

// GET /api/merchants — list all
export async function GET() {
  try {
    const merchants = await getAllMerchants();
    return NextResponse.json(merchants);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST /api/merchants — add one
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const id = 'r_' + Math.random().toString(36).slice(2,9) + '_' + Date.now().toString(36);
    const merchant = await createMerchant({
      id,
      name: body.name || '',
      mid: body.mid || '',
      status: body.status || '',
      source: body.source || '',
      requested: parseInt(body.requested) || 0,
      deployed: parseInt(body.deployed) || 0,
      notes: body.notes || '',
    });
    return NextResponse.json(merchant, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// PUT /api/merchants — bulk import/upsert
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    if (!Array.isArray(body)) {
      return NextResponse.json({ error: 'Expected array of merchants' }, { status: 400 });
    }
    const merchants = body.map((m: any) => ({
      id: 'r_' + Math.random().toString(36).slice(2,9) + '_' + Date.now().toString(36),
      name: m.name || '',
      mid: m.mid || '',
      status: m.status || '',
      source: m.source || '',
      requested: parseInt(m.requested) || 0,
      deployed: parseInt(m.deployed) || 0,
      notes: m.notes || '',
    }));
    const result = await bulkImport(merchants);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
