import type { VercelRequest, VercelResponse } from '@vercel/node';
import { kv } from '@vercel/kv';

const memoryStore = new Map<string, any>();

function hasKVConfigured(): boolean {
  return !!(
    (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) ||
    process.env.KV_URL
  );
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    let slug = req.query.slug as string | undefined;
    if (!slug && req.url) {
      const match = req.url.match(/\/api\/tenants\/([^/?#]+)/i);
      if (match?.[1]) {
        slug = decodeURIComponent(match[1]);
      }
    }
    const useKV = hasKVConfigured();

    if (req.method === 'GET' && !slug) {
      if (useKV) {
        const keys = await kv.keys('tenant:*');
        const tenants = await Promise.all(
          keys.map(async (key) => await kv.get(key))
        );
        return res.status(200).json(tenants.filter(Boolean));
      } else {
        return res.status(200).json(Array.from(memoryStore.values()));
      }
    }

    if (req.method === 'GET' && slug) {
      const data = useKV
        ? await kv.get(`tenant:${slug}`)
        : memoryStore.get(`tenant:${slug}`);
      if (!data) return res.status(404).json({ error: 'Tenant not found' });
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const body = req.body;
      if (!body || !body.slug) {
        return res.status(400).json({ error: 'Missing tenant slug' });
      }
      const item = {
        ...body,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      if (useKV) {
        await kv.set(`tenant:${body.slug}`, item);
      } else {
        memoryStore.set(`tenant:${body.slug}`, item);
      }
      return res.status(201).json({ success: true, slug: body.slug });
    }

    if (req.method === 'PUT' && slug) {
      const existing = useKV
        ? await kv.get(`tenant:${slug}`)
        : memoryStore.get(`tenant:${slug}`);
      if (!existing) return res.status(404).json({ error: 'Tenant not found' });
      const updated = {
        ...(existing as object),
        ...req.body,
        updatedAt: new Date().toISOString(),
      };
      if (useKV) {
        await kv.set(`tenant:${slug}`, updated);
      } else {
        memoryStore.set(`tenant:${slug}`, updated);
      }
      return res.status(200).json({ success: true });
    }

    if (req.method === 'DELETE' && slug) {
      if (useKV) {
        await kv.del(`tenant:${slug}`);
      } else {
        memoryStore.delete(`tenant:${slug}`);
      }
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error: any) {
    console.error('[KV API Error]', error);
    return res.status(500).json({ error: error.message });
  }
}
