-- Schema & PostgREST Schema Cache alignment for Qat Companion (qat_alarms, qat_appointments, qat_cashflow)
CREATE TABLE IF NOT EXISTS public.qat_alarms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug text NOT NULL,
  branch_id text NULL,
  title text NOT NULL,
  alarm_time text NOT NULL,
  repeat_days integer[] NOT NULL DEFAULT ARRAY[0,1,2,3,4,5,6],
  sound_type text NOT NULL DEFAULT 'bell',
  volume numeric(4,2) NOT NULL DEFAULT 0.80,
  is_enabled boolean NOT NULL DEFAULT true,
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.qat_alarms ADD COLUMN IF NOT EXISTS repeat_days integer[] NOT NULL DEFAULT ARRAY[0,1,2,3,4,5,6];
ALTER TABLE public.qat_alarms ADD COLUMN IF NOT EXISTS sound_type text NOT NULL DEFAULT 'bell';
ALTER TABLE public.qat_alarms ADD COLUMN IF NOT EXISTS volume numeric(4,2) NOT NULL DEFAULT 0.80;
ALTER TABLE public.qat_alarms ADD COLUMN IF NOT EXISTS notes text NULL;

CREATE TABLE IF NOT EXISTS public.qat_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug text NOT NULL,
  branch_id text NULL,
  title text NOT NULL,
  appointment_date date NOT NULL,
  appointment_time text NOT NULL,
  contact_name text NULL,
  contact_phone text NULL,
  channel text NOT NULL DEFAULT 'whatsapp',
  reminder_minutes integer NOT NULL DEFAULT 15,
  auto_alarm boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'pending',
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.qat_appointments ADD COLUMN IF NOT EXISTS appointment_date date;
ALTER TABLE public.qat_appointments ADD COLUMN IF NOT EXISTS appointment_time text;
ALTER TABLE public.qat_appointments ADD COLUMN IF NOT EXISTS reminder_minutes integer NOT NULL DEFAULT 15;
ALTER TABLE public.qat_appointments ADD COLUMN IF NOT EXISTS channel text NOT NULL DEFAULT 'whatsapp';
ALTER TABLE public.qat_appointments ADD COLUMN IF NOT EXISTS auto_alarm boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.qat_cashflow (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug text NOT NULL,
  branch_id text NULL,
  entry_date date NOT NULL,
  entry_type text NOT NULL DEFAULT 'expense',
  category text NOT NULL DEFAULT 'عام',
  title text NOT NULL,
  amount numeric(15,2) NOT NULL,
  currency text NOT NULL DEFAULT 'YER',
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

NOTIFY pgrst, 'reload schema';
