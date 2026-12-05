-- Gestrô Migration 0003: Enable Supabase Realtime publication on operational tables

DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'missions',
    'flight_stages',
    'payload_items',
    'launch_gates',
    'audit_events'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH v_table IN ARRAY v_tables LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = v_table
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
      END IF;
    END LOOP;
  END IF;
END $$;
