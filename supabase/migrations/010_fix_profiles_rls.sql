-- Migration 010: Fix infinite recursion in profiles RLS policy
-- The admin check policy in 008 queried profiles from within a profiles policy,
-- causing infinite recursion. Fix: use a SECURITY DEFINER function that bypasses RLS.

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Drop the recursive policy and replace with non-recursive version
DROP POLICY IF EXISTS "Admins can read all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can read own profile"   ON public.profiles;

CREATE POLICY "Users can view profiles"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.is_admin());
