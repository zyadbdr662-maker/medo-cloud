import { openDB, DBSchema } from 'idb';

interface MutationItem {
  id: string;
  tenant_slug: string;
  table_name: string;
  operation: 'INSERT' | 'UPDATE' | 'DELETE';
  payload: any;
  timestamp: number;
}

interface MeDoErpDB extends DBSchema {
  mutation_queue: {
    key: string;
    value: MutationItem;
    indexes: { 'by-timestamp': number };
  };
  local_cache: {
    key: string;
    value: {
      key: string;
      data: any;
      timestamp: number;
    };
  };
}

export const initOfflineDb = async () => {
  return openDB<MeDoErpDB>('medo-erp-offline-db', 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('mutation_queue')) {
        const mutationStore = db.createObjectStore('mutation_queue', { keyPath: 'id' });
        mutationStore.createIndex('by-timestamp', 'timestamp');
      }
      if (!db.objectStoreNames.contains('local_cache')) {
        db.createObjectStore('local_cache', { keyPath: 'key' });
      }
    },
  });
};

export const enqueueMutation = async (
  tenant_slug: string,
  table_name: string,
  operation: 'INSERT' | 'UPDATE' | 'DELETE',
  payload: any
) => {
  const db = await initOfflineDb();
  const mutation: MutationItem = {
    id: `mut_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    tenant_slug,
    table_name,
    operation,
    payload,
    timestamp: Date.now(),
  };
  await db.put('mutation_queue', mutation);
  return mutation;
};

export const getMutationQueue = async (): Promise<MutationItem[]> => {
  const db = await initOfflineDb();
  return db.getAllFromIndex('mutation_queue', 'by-timestamp');
};

export const removeMutation = async (id: string) => {
  const db = await initOfflineDb();
  await db.delete('mutation_queue', id);
};

export const setLocalCache = async (key: string, data: any) => {
  const db = await initOfflineDb();
  await db.put('local_cache', { key, data, timestamp: Date.now() });
};

export const getLocalCache = async (key: string) => {
  const db = await initOfflineDb();
  const record = await db.get('local_cache', key);
  return record ? record.data : null;
};
