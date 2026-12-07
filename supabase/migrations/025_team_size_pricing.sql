-- MANUAL SQL EDITOR ONLY: apply to RoofViz/ExteriorViz (gqqvxzxzuaevsuwazaqx) after 024.
-- 2026-12-07 pricing change: plans are tiered by team size (Solo 1 / Team 5 /
-- Company 15 / Enterprise unlimited). Free and Pay As You Go are retired: a new
-- company has no plan until it starts a Stripe trial, and a canceled subscription
-- loses access instead of falling back to a free allowance. Every paid plan can share.
-- Internal plan keys are unchanged (starter/pro/business/business_pro); 'free' now
-- means "no plan". No customer rows are deleted.
BEGIN;

-- New companies start with no plan and no allowance until checkout/trial.
CREATE OR REPLACE FUNCTION public.create_default_subscription()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.subscriptions (tenant_id, plan, visualization_limit, status)
  VALUES (NEW.id, 'free', 0, 'incomplete');
  RETURN NEW;
END;
$$;

-- Sharing is included with every paid plan (and trials of them).
CREATE OR REPLACE FUNCTION public.tenant_has_sharing_access(p_tenant_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.subscriptions WHERE tenant_id = p_tenant_id
    AND plan IN ('starter','pro','business','business_pro') AND status IN ('active','trialing')
    AND current_period_end > now());
$$;

-- Canceled subscriptions end access (was: fall back to free/active/5).
CREATE OR REPLACE FUNCTION public.apply_stripe_subscription_event(
  p_event_id text, p_created bigint, p_customer_id text, p_subscription_id text,
  p_tenant_id uuid, p_plan text, p_status text, p_limit integer,
  p_period_start timestamptz, p_period_end timestamptz, p_deleted boolean
) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  existing public.subscriptions%ROWTYPE;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO existing FROM public.subscriptions
    WHERE stripe_customer_id = p_customer_id
      AND (p_tenant_id IS NULL OR tenant_id = p_tenant_id) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Subscription customer mapping not ready'; END IF;
  IF EXISTS (SELECT 1 FROM public.stripe_processed_events WHERE id = p_event_id) THEN RETURN 'duplicate'; END IF;
  IF p_created < existing.stripe_event_created
    OR (existing.stripe_subscription_id IS NOT NULL AND existing.stripe_subscription_id <> p_subscription_id) THEN
    INSERT INTO public.stripe_processed_events(id) VALUES (p_event_id) ON CONFLICT DO NOTHING;
    RETURN 'stale';
  END IF;
  UPDATE public.subscriptions SET
    stripe_subscription_id = CASE WHEN p_deleted THEN NULL ELSE p_subscription_id END,
    plan = CASE WHEN p_deleted THEN 'free' ELSE p_plan END,
    status = CASE WHEN p_deleted THEN 'canceled' ELSE p_status END,
    visualization_limit = CASE WHEN p_deleted THEN 0 ELSE p_limit END,
    current_period_start = CASE WHEN p_deleted THEN NULL ELSE p_period_start END,
    current_period_end = CASE WHEN p_deleted THEN NULL ELSE p_period_end END,
    stripe_event_created = p_created
  WHERE id = existing.id;
  INSERT INTO public.stripe_processed_events(id) VALUES (p_event_id);
  RETURN 'applied';
END;
$$;

-- Seat limits by plan: Solo 1, Team 5, Company 15, Enterprise unlimited.
CREATE OR REPLACE FUNCTION public.create_team_invite(
  p_inviter_id uuid, p_email text, p_role text, p_token text, p_expires_at timestamptz
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor public.profiles%ROWTYPE;
  sub public.subscriptions%ROWTYPE;
  invitation public.invites%ROWTYPE;
  seat_limit integer;
  occupied bigint;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO actor FROM public.profiles WHERE id = p_inviter_id;
  IF NOT FOUND OR actor.role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'Only admins can invite members' USING ERRCODE = '42501';
  END IF;
  IF p_role NOT IN ('rep', 'admin', 'demo') OR p_email IS NULL OR length(trim(p_email)) = 0
    OR p_token !~ '^[a-f0-9]{64}$' OR p_expires_at IS NULL OR p_expires_at <= now() THEN
    RAISE EXCEPTION 'Invalid invitation';
  END IF;
  PERFORM 1 FROM public.tenants WHERE id = actor.tenant_id FOR UPDATE;
  SELECT * INTO sub FROM public.subscriptions WHERE tenant_id = actor.tenant_id;
  IF NOT FOUND OR sub.status NOT IN ('active', 'trialing')
    OR (sub.plan <> 'free' AND (sub.current_period_end IS NULL OR sub.current_period_end <= now())) THEN
    RAISE EXCEPTION 'Update billing before adding members' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.invites WHERE tenant_id = actor.tenant_id
    AND lower(email) = lower(trim(p_email)) AND accepted_at IS NULL AND expires_at > now())
    OR EXISTS (SELECT 1 FROM public.profiles p JOIN auth.users u ON u.id = p.id
      WHERE p.tenant_id = actor.tenant_id AND lower(u.email) = lower(trim(p_email))) THEN
    RAISE EXCEPTION 'This person is already a member or has a pending invitation' USING ERRCODE = '23505';
  END IF;
  seat_limit := CASE sub.plan WHEN 'starter' THEN 1 WHEN 'pro' THEN 5
    WHEN 'business' THEN 15 WHEN 'business_pro' THEN -1 ELSE 1 END;
  SELECT (SELECT count(*) FROM public.profiles WHERE tenant_id = actor.tenant_id)
    + (SELECT count(*) FROM public.invites WHERE tenant_id = actor.tenant_id
      AND accepted_at IS NULL AND expires_at > now()) INTO occupied;
  IF seat_limit <> -1 AND occupied >= seat_limit THEN
    RAISE EXCEPTION 'Your plan has no available team seats' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.invites(tenant_id,email,role,token,expires_at)
    VALUES (actor.tenant_id, lower(trim(p_email)), p_role, p_token, p_expires_at) RETURNING * INTO invitation;
  RETURN to_jsonb(invitation);
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_team_invite(p_user_id uuid, p_token text, p_full_name text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  invitation public.invites%ROWTYPE;
  sub public.subscriptions%ROWTYPE;
  verified_email text;
  seat_limit integer;
  occupied bigint;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO invitation FROM public.invites WHERE token = p_token;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid or expired invitation' USING ERRCODE = 'P0002'; END IF;
  PERFORM 1 FROM public.tenants WHERE id = invitation.tenant_id FOR UPDATE;
  SELECT * INTO invitation FROM public.invites WHERE token = p_token FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or expired invitation' USING ERRCODE = 'P0002';
  END IF;
  SELECT email INTO verified_email FROM auth.users WHERE id = p_user_id AND email_confirmed_at IS NOT NULL;
  IF verified_email IS NULL OR lower(verified_email) <> lower(invitation.email) THEN
    RAISE EXCEPTION 'Sign in with the verified email address this invitation was sent to' USING ERRCODE = '42501';
  END IF;
  IF invitation.accepted_at IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id AND tenant_id = invitation.tenant_id) THEN
      RETURN jsonb_build_object('success', true);
    END IF;
    RAISE EXCEPTION 'This invitation was already accepted' USING ERRCODE = 'P0002';
  END IF;
  IF invitation.expires_at IS NULL OR invitation.expires_at <= now() THEN
    RAISE EXCEPTION 'Invalid or expired invitation' USING ERRCODE = 'P0002';
  END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'This account already belongs to a team' USING ERRCODE = '23505';
  END IF;
  SELECT * INTO sub FROM public.subscriptions WHERE tenant_id = invitation.tenant_id;
  IF NOT FOUND OR sub.status NOT IN ('active', 'trialing')
    OR (sub.plan <> 'free' AND (sub.current_period_end IS NULL OR sub.current_period_end <= now())) THEN
    RAISE EXCEPTION 'The team must update billing before adding members' USING ERRCODE = '42501';
  END IF;
  seat_limit := CASE sub.plan WHEN 'starter' THEN 1 WHEN 'pro' THEN 5
    WHEN 'business' THEN 15 WHEN 'business_pro' THEN -1 ELSE 1 END;
  SELECT count(*) INTO occupied FROM public.profiles WHERE tenant_id = invitation.tenant_id;
  IF seat_limit <> -1 AND occupied >= seat_limit THEN
    RAISE EXCEPTION 'This team has no available seats' USING ERRCODE = 'P0001';
  END IF;
  IF invitation.role NOT IN ('rep', 'admin', 'demo') THEN
    RAISE EXCEPTION 'Invalid invitation role' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.profiles(id,tenant_id,full_name,role)
    VALUES (p_user_id,invitation.tenant_id,p_full_name,invitation.role);
  UPDATE public.invites SET accepted_at = now() WHERE id = invitation.id;
  RETURN jsonb_build_object('success', true);
END;
$$;

-- Test accounts (no contractor customers yet):
--   Test Company -> Company plan, comped through 2027-06-30 for QA.
--   Bar 9 Roofing -> no plan, so the 14-day trial checkout can be tested (Stripe test card).
UPDATE public.subscriptions SET plan = 'business', status = 'active', visualization_limit = 2000,
  current_period_start = now(), current_period_end = '2027-06-30T00:00:00Z'
WHERE tenant_id = '85c6b948-4ac4-4f20-8dbe-5b6ab7f364f0';
UPDATE public.subscriptions SET plan = 'free', status = 'incomplete', visualization_limit = 0,
  current_period_start = NULL, current_period_end = NULL
WHERE tenant_id = 'c27e275a-33bf-4056-8a1c-ced31aab7187' AND stripe_subscription_id IS NULL;

COMMIT;

-- Verification (read-only)
SELECT t.name, s.plan, s.status, s.visualization_limit, s.current_period_end
FROM public.subscriptions s JOIN public.tenants t ON t.id = s.tenant_id ORDER BY t.name;
