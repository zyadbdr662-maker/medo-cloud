import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * ============================================================
 * 📁 الملف: src/lib/supabaseClient.ts
 * الوظيفة: إعداد عميل Supabase الموحد لإدارة المنظومة السحابية (MeDo ERP SaaS)
 * ============================================================
 */

const rawUrl =
  import.meta.env.VITE_SUPABASE_URL ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL ||
  "";

const rawKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "";

export const supabaseUrl = String(rawUrl).trim();
export const supabaseAnonKey = String(rawKey).trim();

const missingEnvKeys: string[] = [];
if (!supabaseUrl) {
  missingEnvKeys.push("VITE_SUPABASE_URL (أو NEXT_PUBLIC_SUPABASE_URL)");
}
if (!supabaseAnonKey) {
  missingEnvKeys.push(
    "VITE_SUPABASE_ANON_KEY (أو NEXT_PUBLIC_SUPABASE_ANON_KEY أو VITE_SUPABASE_PUBLISHABLE_KEY)"
  );
}

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabaseConfigError = isSupabaseConfigured
  ? null
  : `إعدادات Supabase مفقودة: يرجى ضبط ${missingEnvKeys.join(" و ")} ثم إعادة تشغيل الخادم.`;

if (!isSupabaseConfigured) {
  console.error(`[Supabase Config Error] ${supabaseConfigError}`);
}

function createMissingSupabaseProxy(errorMessage: string): SupabaseClient {
  const makeError = () => ({
    message: errorMessage,
    details: "Missing Supabase environment variables",
    hint: "Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_*)",
    code: "SUPABASE_ENV_MISSING",
    name: "SupabaseConfigError",
  });

  const createQueryBuilder = (): any => {
    const result = {
      data: null,
      error: makeError(),
      count: null,
      status: 0,
      statusText: "Supabase Not Configured",
    };

    const builder: any = new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === "then") {
            return (onFulfilled: any, onRejected?: any) => {
              console.error(`[Supabase Config Error] ${errorMessage}`);
              return Promise.resolve(result).then(onFulfilled, onRejected);
            };
          }
          if (prop === "catch") {
            return (onRejected: any) => Promise.resolve(result).catch(onRejected);
          }
          if (prop === "finally") {
            return (onFinally: any) => Promise.resolve(result).finally(onFinally);
          }
          if (prop === Symbol.toStringTag) return "SupabaseUnconfiguredQueryBuilder";
          return () => builder;
        },
      }
    );
    return builder;
  };

  const authStub = new Proxy(
    {
      onAuthStateChange: () => ({
        data: {
          subscription: {
            id: "unconfigured",
            callback: () => {},
            unsubscribe: () => {},
          },
        },
      }),
      getSession: async () => ({
        data: { session: null },
        error: makeError(),
      }),
      getUser: async () => ({
        data: { user: null },
        error: makeError(),
      }),
      signOut: async () => ({
        error: null,
      }),
    },
    {
      get(target: any, prop) {
        if (prop in target) return target[prop];
        return async () => {
          console.error(`[Supabase Auth Config Error] ${errorMessage}`);
          return { data: null, error: makeError() };
        };
      },
    }
  );

  const storageBucketStub = new Proxy(
    {},
    {
      get() {
        return async () => {
          console.error(`[Supabase Storage Config Error] ${errorMessage}`);
          return { data: null, error: makeError() };
        };
      },
    }
  );

  const channelStub: any = {
    on: () => channelStub,
    subscribe: () => channelStub,
    unsubscribe: async () => "ok",
  };

  return new Proxy(
    {
      auth: authStub,
      storage: {
        from: () => storageBucketStub,
      },
      from: () => createQueryBuilder(),
      rpc: () => createQueryBuilder(),
      channel: () => channelStub,
      removeChannel: async () => "ok",
    },
    {
      get(target: any, prop) {
        if (prop in target) return target[prop];
        return () => createQueryBuilder();
      },
    }
  ) as unknown as SupabaseClient;
}

export const supabase: SupabaseClient = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : createMissingSupabaseProxy(supabaseConfigError!);

export const sharedSupabaseClient: SupabaseClient = supabase;
