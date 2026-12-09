-- Solo para el Postgres local: imita lo mínimo de Supabase que usan las migraciones
create role anon;
create role authenticated;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean);
create publication supabase_realtime;
-- Supabase concede estos permisos por defecto; RLS sigue limitando las filas
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant select on tables to anon, authenticated;
