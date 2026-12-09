import { db } from '../db/database';
import type { BarcodeMapping } from '../domain/types';

/** ユーザーがローカル登録したバーコード紐付け */
export const barcodeRepository = {
  async get(code: string): Promise<BarcodeMapping | undefined> {
    return db.barcodes.get(code);
  },
  async list(): Promise<BarcodeMapping[]> {
    return db.barcodes.orderBy('updatedAt').reverse().toArray();
  },
  async save(mapping: Omit<BarcodeMapping, 'updatedAt'>): Promise<void> {
    await db.barcodes.put({ ...mapping, updatedAt: Date.now() });
  },
  async remove(code: string): Promise<void> {
    await db.barcodes.delete(code);
  },
};
