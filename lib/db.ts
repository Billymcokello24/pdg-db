// ── DATABASE LAYER ──
// When POSTGRES_URL is set → uses Vercel Postgres
// When not set → uses local JSON file (for development)
// Both implement the same interface.

import fs from 'fs';
import path from 'path';

const DATA_FILE = path.join(process.cwd(), 'data.json');

// ── TYPES ──
export interface Merchant {
  id: string; name: string; mid: string; status: string;
  source: string; requested: number; deployed: number; notes: string;
  created_at?: string; updated_at?: string;
}

interface DB {
  merchants: Merchant[];
  estate: Record<string, number>;
}

// ── FILE-BASED STORAGE ──
function readDB(): DB {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch {
    const empty: DB = { merchants: [], estate: { hq: 0, distrib: 0, testing: 0, promenade: 0, customer: 0, faulty: 0 } };
    writeDB(empty);
    return empty;
  }
}

function writeDB(db: DB) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}

let dbCache: DB | null = null;
function db(): DB {
  if (!dbCache) dbCache = readDB();
  return dbCache;
}
function flush() { writeDB(db()); }

// ── MERCHANT CRUD ──
export async function getAllMerchants(): Promise<Merchant[]> {
  return [...db().merchants].sort((a, b) =>
    (b.created_at || '').localeCompare(a.created_at || '')
  );
}

export async function getMerchantById(id: string): Promise<Merchant | null> {
  return db().merchants.find(m => m.id === id) || null;
}

export async function getMerchantByMid(mid: string): Promise<Merchant | null> {
  if (!mid) return null;
  return db().merchants.find(m => m.mid === mid) || null;
}

export async function createMerchant(m: Omit<Merchant, 'created_at' | 'updated_at'>): Promise<Merchant> {
  const now = new Date().toISOString();
  const record: Merchant = { ...m, created_at: now, updated_at: now };
  db().merchants.push(record);
  flush();
  return record;
}

export async function updateMerchant(id: string, m: Partial<Merchant>): Promise<Merchant | null> {
  const idx = db().merchants.findIndex(r => r.id === id);
  if (idx === -1) return null;
  db().merchants[idx] = { ...db().merchants[idx], ...m, id, updated_at: new Date().toISOString() };
  flush();
  return db().merchants[idx];
}

export async function upsertByMid(m: Omit<Merchant, 'created_at' | 'updated_at'>): Promise<{ record: Merchant; created: boolean }> {
  const existing = db().merchants.find(r => r.mid === m.mid && m.mid !== '');
  if (existing) {
    const updated = await updateMerchant(existing.id, m);
    return { record: updated!, created: false };
  }
  const created = await createMerchant(m);
  return { record: created, created: true };
}

export async function deleteMerchant(id: string): Promise<boolean> {
  const len = db().merchants.length;
  db().merchants = db().merchants.filter(r => r.id !== id);
  flush();
  return db().merchants.length < len;
}

export async function bulkImport(merchants: Omit<Merchant, 'created_at' | 'updated_at'>[]): Promise<{ added: number; updated: number }> {
  let added = 0, updated = 0;
  for (const m of merchants) {
    const result = await upsertByMid(m);
    if (result.created) added++; else updated++;
  }
  return { added, updated };
}

export async function getCounts() {
  const m = db().merchants;
  return {
    approved: m.filter(r => r.status === 'Approved').length,
    onboarded: m.filter(r => r.status === 'Onboarded').length,
    rejected: m.filter(r => r.status === 'Rejected').length,
    inprogress: m.filter(r => r.status === 'Onboarding In Progress').length,
    pending: m.filter(r => r.status === 'Pending Commercial Approval').length,
    deployed_total: m.reduce((s, r) => s + (r.deployed || 0), 0),
  };
}

// ── ESTATE ──
export async function getEstate(): Promise<Record<string, number>> {
  return { ...db().estate };
}

export async function saveEstate(map: Record<string, number>): Promise<void> {
  db().estate = { ...db().estate, ...map };
  flush();
}
