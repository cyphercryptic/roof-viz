import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from '@/lib/rate-limit';
import { hasGenerationAccess } from '@/lib/security-policy';
import { canViewAnalytics } from '@/lib/plan-features';

// PostgREST silently caps unranged selects at 1000 rows, which understates every
// aggregate for busy tenants. Page through with .range() until a short page.
// Builders are single-use, so the caller passes a factory.
const PAGE_SIZE = 1000;
async function fetchAllRows<T>(
  buildQuery: () => PromiseLike<{ data: T[] | null; error: unknown }> & {
    range: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>;
  }
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await buildQuery().range(from, from + PAGE_SIZE - 1);
    if (error || !data) throw new Error('Analytics query failed');
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  return rows;
}

async function getAnalytics() {
  const supabase = await createClient();

  // Auth check
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('tenant_id, role')
    .eq('id', user.id)
    .single();

  if (profileError && profileError.code !== 'PGRST116') throw new Error('Profile query failed');
  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
  }

  // Role gate: must be admin or owner
  if (profile.role !== 'admin' && profile.role !== 'owner') {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }

  const adminSupabase = createAdminClient();

  // Rate limit by user
  const rateCheck = await checkRateLimit(adminSupabase, user.id, '/api/analytics', RATE_LIMITS.general);
  if (!rateCheck.allowed) return rateLimitResponse(rateCheck);

  // Plan gate: must be business or business_pro
  const { data: subscription, error: subscriptionError } = await adminSupabase
    .from('subscriptions')
    .select('plan, status, current_period_end')
    .eq('tenant_id', profile.tenant_id)
    .single();

  if (subscriptionError && subscriptionError.code !== 'PGRST116') throw new Error('Subscription query failed');
  if (!subscription || !hasGenerationAccess(subscription) || !canViewAnalytics(subscription.plan)) {
    return NextResponse.json(
      { error: 'Analytics is available on Business plans and above' },
      { status: 403 }
    );
  }

  const tenantId = profile.tenant_id;

  // Total completed visualizations
  const { count: totalVisualizations, error: totalError } = await adminSupabase
    .from('visualizations')
    .select('*', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .eq('status', 'completed');

  // Visualizations this month
  const now = new Date();
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const { count: thisMonthCount, error: monthError } = await adminSupabase
    .from('visualizations')
    .select('*', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .eq('status', 'completed')
    .gte('created_at', startOfMonth.toISOString());

  if (totalError || monthError || totalVisualizations === null || thisMonthCount === null) {
    throw new Error('Analytics counts unavailable');
  }

  // Average processing time
  const processingData = await fetchAllRows<{ processing_time_ms: number | null }>(() =>
    adminSupabase
      .from('visualizations')
      .select('processing_time_ms')
      .eq('tenant_id', tenantId)
      .eq('status', 'completed')
      .not('processing_time_ms', 'is', null)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
  );

  let avgProcessingTime = 0;
  if (processingData && processingData.length > 0) {
    const total = processingData.reduce((sum, v) => sum + (v.processing_time_ms || 0), 0);
    avgProcessingTime = Math.round(total / processingData.length);
  }

  // Most popular products (top 5)
  const allVizProducts = await fetchAllRows<{ product_id: string; products: unknown; siding?: unknown }>(() =>
    adminSupabase
      .from('visualizations')
      .select('product_id, products!product_id(id, name, brand, color), siding:products!secondary_product_id(id, name, brand, color)')
      .eq('tenant_id', tenantId)
      .eq('status', 'completed')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
  );

  const productCounts: Record<string, { name: string; brand: string; color: string; count: number }> = {};
  if (allVizProducts) {
    for (const v of allVizProducts) {
      // Roof + siding renders count toward both products.
      const used = [v.products, v.siding] as unknown as ({ id: string; name: string; brand: string; color: string } | null | undefined)[];
      for (const product of used) {
        if (!product) continue;
        if (!productCounts[product.id]) {
          productCounts[product.id] = { name: product.name, brand: product.brand, color: product.color, count: 0 };
        }
        productCounts[product.id].count++;
      }
    }
  }
  const popularProducts = Object.values(productCounts)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // Visualizations per rep (join profiles for name)
  const allVizReps = await fetchAllRows<{ created_by: string; created_at: string; profiles: unknown }>(() =>
    adminSupabase
      .from('visualizations')
      .select('created_by, created_at, profiles(id, full_name)')
      .eq('tenant_id', tenantId)
      .eq('status', 'completed')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
  );

  const repStats: Record<string, { name: string; count: number; lastActive: string }> = {};
  if (allVizReps) {
    for (const v of allVizReps) {
      const repId = v.created_by;
      const creator = v.profiles as unknown as { id: string; full_name: string } | null;
      if (!creator) continue;
      if (!repStats[repId]) {
        repStats[repId] = { name: creator.full_name, count: 0, lastActive: v.created_at };
      }
      repStats[repId].count++;
      if (v.created_at > repStats[repId].lastActive) {
        repStats[repId].lastActive = v.created_at;
      }
    }
  }
  const repsPerformance = Object.values(repStats).sort((a, b) => b.count - a.count);

  // Daily visualization count for last 30 days
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 29);
  thirtyDaysAgo.setUTCHours(0, 0, 0, 0);

  const dailyVizData = await fetchAllRows<{ created_at: string }>(() =>
    adminSupabase
      .from('visualizations')
      .select('created_at')
      .eq('tenant_id', tenantId)
      .eq('status', 'completed')
      .gte('created_at', thirtyDaysAgo.toISOString())
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
  );

  // Build daily counts map
  const dailyCounts: Record<string, number> = {};
  // Initialize all 30 days with 0
  for (let i = 0; i < 30; i++) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - (29 - i));
    const key = d.toISOString().split('T')[0];
    dailyCounts[key] = 0;
  }
  if (dailyVizData) {
    for (const v of dailyVizData) {
      const key = v.created_at.split('T')[0];
      if (dailyCounts[key] !== undefined) {
        dailyCounts[key]++;
      }
    }
  }
  const dailyActivity = Object.entries(dailyCounts).map(([date, count]) => ({ date, count }));

  return NextResponse.json({
    totalVisualizations: totalVisualizations ?? 0,
    thisMonth: thisMonthCount ?? 0,
    avgProcessingTime,
    activeReps: repsPerformance.length,
    popularProducts,
    repsPerformance,
    dailyActivity,
  });
}

export async function GET() {
  try {
    return await getAnalytics();
  } catch {
    console.error('Analytics data unavailable');
    return NextResponse.json({ error: 'Analytics is temporarily unavailable. Please try again.' }, { status: 503 });
  }
}
