-- MANUAL SQL EDITOR ONLY: apply to the canonical RoofViz project (gqqvxzxzuaevsuwazaqx)
-- after 019–023, in the same coordinated cutover.
-- Adds the siding category and roof + siding renders (one visualization that uses a
-- roofing product_id plus a siding secondary_product_id). Windows/doors stay valid
-- in the schema; the application decides which categories are offered.
BEGIN;

ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_unified_category_check;
ALTER TABLE public.products ADD CONSTRAINT products_unified_category_check
  CHECK (category IN ('roofing', 'siding', 'window', 'sliding_glass_door', 'entry_door'));

ALTER TABLE public.visualizations DROP CONSTRAINT IF EXISTS visualizations_unified_category_check;
ALTER TABLE public.visualizations ADD CONSTRAINT visualizations_unified_category_check
  CHECK (category IN ('roofing', 'siding', 'window', 'sliding_glass_door', 'entry_door'));

-- Roofing and siding are exterior-only edits.
ALTER TABLE public.visualizations DROP CONSTRAINT IF EXISTS visualizations_perspective_check;
ALTER TABLE public.visualizations ADD CONSTRAINT visualizations_perspective_check
  CHECK (perspective IN ('exterior', 'interior') AND (category NOT IN ('roofing', 'siding') OR perspective = 'exterior'));

-- Products are soft-deleted (is_active = false), matching product_id's plain reference.
ALTER TABLE public.visualizations
  ADD COLUMN IF NOT EXISTS secondary_product_id UUID REFERENCES public.products(id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'visualizations_secondary_product_check' AND conrelid = 'public.visualizations'::regclass) THEN
    ALTER TABLE public.visualizations ADD CONSTRAINT visualizations_secondary_product_check
      CHECK (secondary_product_id IS NULL OR (secondary_product_id <> product_id AND category = 'roofing'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_visualizations_secondary_product ON public.visualizations (secondary_product_id)
  WHERE secondary_product_id IS NOT NULL;

-- The second product must be an active-or-historical SIDING product of the same tenant.
-- Same error code and message as guard_visualization_insert's tenant checks.
CREATE OR REPLACE FUNCTION public.guard_visualization_secondary_product()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.secondary_product_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.products
    WHERE id = NEW.secondary_product_id AND tenant_id = NEW.tenant_id AND category = 'siding'
  ) THEN
    RAISE EXCEPTION 'Invalid visualization tenant data' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_visualization_secondary_product() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_visualization_secondary_product ON public.visualizations;
CREATE TRIGGER guard_visualization_secondary_product
  BEFORE INSERT OR UPDATE OF secondary_product_id, tenant_id ON public.visualizations
  FOR EACH ROW EXECUTE FUNCTION public.guard_visualization_secondary_product();

COMMENT ON COLUMN public.visualizations.secondary_product_id IS 'Siding product rendered together with the roofing product_id (roof + siding).';
COMMENT ON COLUMN public.products.attributes IS 'Category-specific configuration: siding profile/color description, or window and door options; empty object for roofing.';

COMMIT;

-- Verification (read-only)
SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
WHERE conrelid IN ('public.products'::regclass, 'public.visualizations'::regclass)
  AND conname IN ('products_unified_category_check', 'visualizations_unified_category_check', 'visualizations_perspective_check', 'visualizations_secondary_product_check');
SELECT category, count(*) AS products FROM public.products GROUP BY category;
