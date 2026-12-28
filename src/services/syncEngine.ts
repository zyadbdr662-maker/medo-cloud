import { getMutationQueue, removeMutation } from './offlineDb';
import { supabase } from '../lib/supabaseClient';

class SyncEngine {
  private isSyncing = false;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('sync-needed', () => {
        this.processQueue();
      });
    }
  }

  public async processQueue() {
    if (this.isSyncing || !navigator.onLine) return;
    this.isSyncing = true;

    try {
      const queue = await getMutationQueue();
      if (queue.length === 0) {
        this.isSyncing = false;
        return;
      }

      console.log(`[SyncEngine] Processing ${queue.length} offline mutations...`);

      for (const item of queue) {
        let success = false;
        let attempts = 0;
        const delays = [5000, 15000, 30000]; // 5s, 15s, 30s exponential backoff

        while (!success && attempts < 3) {
          try {
            const { table_name, operation, payload } = item;
            if (!table_name || typeof table_name !== 'string' || !table_name.trim()) {
              console.error('[SyncEngine] اسم الجدول غير صالح:', item);
              await removeMutation(item.id);
              break;
            }

            if (operation === 'INSERT') {
              const { error } = await supabase.from(table_name).insert(payload);
              if (error) throw error;
            } else if (operation === 'UPDATE') {
              const { id, ...updateData } = payload;
              const { error } = await supabase.from(table_name).update(updateData).eq('id', id);
              if (error) throw error;
            } else if (operation === 'DELETE') {
              const { error } = await supabase.from(table_name).delete().eq('id', payload.id);
              if (error) throw error;
            }

            success = true;
            await removeMutation(item.id);
            console.log(`[SyncEngine] Successfully synced mutation ${item.id} on table ${table_name}`);
          } catch (err) {
            attempts++;
            console.warn(`[SyncEngine] Attempt ${attempts} failed for mutation ${item.id}:`, err);
            if (attempts < 3) {
              await new Promise((res) => setTimeout(res, delays[attempts - 1]));
            }
          }
        }
      }
    } catch (e) {
      console.error('[SyncEngine] Sync queue error:', e);
    } finally {
      this.isSyncing = false;
    }
  }
}

export const syncEngine = new SyncEngine();
