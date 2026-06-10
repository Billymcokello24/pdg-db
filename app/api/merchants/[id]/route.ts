import { NextRequest, NextResponse } from 'next/server';
import { getMerchantById, updateMerchant, deleteMerchant } from '@/lib/db';

// GET /api/merchants/:id
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const merchant = await getMerchantById(params.id);
    if (!merchant) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(merchant);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// PUT /api/merchants/:id
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json();
    const updated = await updateMerchant(params.id, {
      name: body.name,
      mid: body.mid,
      status: body.status,
      source: body.source,
      requested: body.requested !== undefined ? parseInt(body.requested) : undefined,
      deployed: body.deployed !== undefined ? parseInt(body.deployed) : undefined,
      notes: body.notes,
    });
    if (!updated) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// DELETE /api/merchants/:id
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const ok = await deleteMerchant(params.id);
    if (!ok) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
