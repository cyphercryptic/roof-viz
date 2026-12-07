'use client';

import { useEffect, useState, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useUser } from '@/hooks/useUser';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { BeforeAfterSlider } from '@/components/visualize/BeforeAfterSlider';
import { Input } from '@/components/ui/input';
import {
  Image as ImageIcon, Loader2,
  Share2, Link2, Check, Search, FolderOpen, ArrowLeft,
  GitCompareArrows, Plus, FileText,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { canShare, canGeneratePdf } from '@/lib/plan-features';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { Visualization, Product } from '@/types';
import NextImage from 'next/image';

interface VisualizationWithProduct extends Visualization {
  products: Product;
  /** Siding rendered together with the roof (roof + siding visualizations). */
  siding?: Product | null;
}

interface Project {
  key: string;
  customerName: string;
  customerAddress: string;
  visualizations: VisualizationWithProduct[];
  latestDate: string;
}

type View = 'projects' | 'detail';

/** Display helpers: roof + siding renders name both products. */
function vizName(v: { products?: Product | null; siding?: Product | null }): string | undefined {
  return v.siding ? `${v.products?.name ?? 'Roof'} + ${v.siding.name}` : v.products?.name;
}
function vizColor(v: { products?: Product | null; siding?: Product | null }): string | undefined {
  return v.siding ? `${v.products?.color ?? ''} + ${v.siding.color}` : v.products?.color;
}
function vizBrand(v: { products?: Product | null; siding?: Product | null }): string | undefined {
  return v.siding ? 'Roof + Siding' : v.products?.brand;
}

export default function GalleryPage() {
  const [visualizations, setVisualizations] = useState<VisualizationWithProduct[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [plan, setPlan] = useState<string>('');

  // Navigation
  const [view, setView] = useState<View>('projects');
  const [activeProjectKey, setActiveProjectKey] = useState<string | null>(null);

  // Single visualization modal
  const [selectedViz, setSelectedViz] = useState<VisualizationWithProduct | null>(null);

  // Compare mode (2 selections with before/after slider)
  const [compareMode, setCompareMode] = useState(false);
  const [compareA, setCompareA] = useState<VisualizationWithProduct | null>(null);
  const [compareB, setCompareB] = useState<VisualizationWithProduct | null>(null);

  // Share state
  const [sharing, setSharing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const supabase = createClient();
  const router = useRouter();
  const { profile } = useUser();

  useEffect(() => {
    loadVisualizations();
  }, [profile]); // eslint-disable-line react-hooks/exhaustive-deps

  async function loadVisualizations() {
    if (!profile) return;
    setLoading(true);
    setLoadError(null);
    setImageError(false);
    try {
      const { data: sub, error: subError } = await supabase.from('subscriptions').select('plan').eq('tenant_id', profile.tenant_id).single();
      if (subError) throw subError;
      setPlan(sub?.plan || '');
      const rows: VisualizationWithProduct[] = [];
      for (let start = 0; ; start += 500) {
        let query = supabase.from('visualizations').select('*, products!product_id(*), siding:products!secondary_product_id(*)').eq('tenant_id', profile.tenant_id)
          .order('created_at', { ascending: false }).order('id', { ascending: false }).range(start, start + 499);
        if (profile.role !== 'admin' && profile.role !== 'owner') query = query.eq('created_by', profile.id);
        const { data, error } = await query;
        if (error || !data) throw error || new Error('Previews unavailable');
        rows.push(...data as VisualizationWithProduct[]);
        if (data.length < 500) break;
      }
      setVisualizations(rows);
      await signImageUrls(rows);
    } catch { setLoadError('We could not load your saved previews. Please try again.'); }
    finally { setLoading(false); }
  }

  async function signImageUrls(vizs: VisualizationWithProduct[]) {
    const completed = vizs.filter(v => v.status === 'completed');
    const byBucket: Record<string, string[]> = {
      'house-photos': [...new Set(completed.map(v => v.original_image_path).filter(Boolean))],
      visualizations: [...new Set(completed.map(v => v.result_image_path).filter(Boolean))] as string[],
    };
    const urls: Record<string, string> = {};
    let failed = false;
    await Promise.all(Object.entries(byBucket).map(async ([bucket, paths]) => {
      for (let start = 0; start < paths.length; start += 100) {
        try {
          const { data, error } = await supabase.storage.from(bucket).createSignedUrls(paths.slice(start, start + 100), 60 * 60 * 4);
          if (error || !data) { failed = true; continue; }
          for (const entry of data) {
            if (entry.signedUrl && entry.path) urls[`${bucket}/${entry.path}`] = entry.signedUrl;
            else failed = true;
          }
        } catch { failed = true; }
      }
    }));
    setSignedUrls(urls);
    setImageError(failed);
  }

  // Group visualizations into projects.
  // If customer name+address are both present, group by those (same customer = same project).
  // Otherwise fall back to original_image_path (same upload session).
  const projects = useMemo(() => {
    const groups: Record<string, Project> = {};

    for (const viz of visualizations) {
      if (viz.status !== 'completed') continue;

      // Use customer name+address as the grouping key when available,
      // otherwise fall back to the uploaded photo path
      const hasCustomerInfo = viz.customer_name?.trim() && viz.customer_address?.trim();
      const key = hasCustomerInfo
        ? `customer::${viz.customer_name!.trim().toLowerCase()}::${viz.customer_address!.trim().toLowerCase()}`
        : `path::${viz.original_image_path}`;

      if (!groups[key]) {
        groups[key] = {
          key,
          customerName: viz.customer_name || 'Untitled Project',
          customerAddress: viz.customer_address || '',
          visualizations: [],
          latestDate: viz.created_at,
        };
      }
      // Update project name/address if this viz has better info
      if (viz.customer_name && groups[key].customerName === 'Untitled Project') {
        groups[key].customerName = viz.customer_name;
      }
      if (viz.customer_address && !groups[key].customerAddress) {
        groups[key].customerAddress = viz.customer_address;
      }
      groups[key].visualizations.push(viz);
    }

    return Object.values(groups).sort(
      (a, b) => new Date(b.latestDate).getTime() - new Date(a.latestDate).getTime()
    );
  }, [visualizations]);

  // Filter projects by search
  const filteredProjects = useMemo(() => {
    if (!searchQuery) return projects;
    const q = searchQuery.toLowerCase();
    return projects.filter((p) =>
      p.customerName.toLowerCase().includes(q) ||
      p.customerAddress.toLowerCase().includes(q) ||
      p.visualizations.some(
        (v) =>
          v.products?.name?.toLowerCase().includes(q) ||
          v.products?.brand?.toLowerCase().includes(q) ||
          v.products?.color?.toLowerCase().includes(q) ||
          v.siding?.name?.toLowerCase().includes(q) ||
          v.siding?.brand?.toLowerCase().includes(q) ||
          v.siding?.color?.toLowerCase().includes(q)
      )
    );
  }, [projects, searchQuery]);

  const activeProject = projects.find((p) => p.key === activeProjectKey) || null;

  function openProject(project: Project) {
    setActiveProjectKey(project.key);
    setView('detail');
    setCompareMode(false);
    setCompareA(null);
    setCompareB(null);
  }

  function backToProjects() {
    setView('projects');
    setActiveProjectKey(null);
    setCompareMode(false);
    setCompareA(null);
    setCompareB(null);
  }

  function toggleCompareSelect(viz: VisualizationWithProduct) {
    if (!compareMode) return;

    if (compareA?.id === viz.id) {
      setCompareA(null);
    } else if (compareB?.id === viz.id) {
      setCompareB(null);
    } else if (!compareA) {
      setCompareA(viz);
    } else if (!compareB) {
      setCompareB(viz);
    } else {
      // Both selected, replace B
      setCompareB(viz);
    }
  }

  async function handleShare(vizId: string) {
    setSharing(true);
    setCopiedLink(false);
    try {
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visualization_id: vizId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const url = `${window.location.origin}/share/${data.token}`;
      setShareUrl(url);
      try { await navigator.clipboard.writeText(url); setCopiedLink(true); toast.success('Share link copied to clipboard!'); setTimeout(() => setCopiedLink(false), 3000); }
      catch { toast.info('Your share link is ready. Select and copy it below.'); }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create share link');
    } finally {
      setSharing(false);
    }
  }

  async function handleDownloadPdf(vizId: string) {
    setGeneratingPdf(true);
    try {
      const res = await fetch('/api/proposal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visualization_id: vizId }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `exterior-proposal-${vizId}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('PDF proposal downloaded!');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to generate PDF');
    } finally {
      setGeneratingPdf(false);
    }
  }

  function getImageUrl(bucket: string, path: string) {
    return signedUrls[`${bucket}/${path}`] || 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="300"%3E%3Crect width="400" height="300" fill="%23eee"/%3E%3Ctext x="200" y="150" text-anchor="middle" fill="%23555"%3EImage unavailable%3C/text%3E%3C/svg%3E';
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-orange border-t-transparent" />
      </div>
    );
  }

  if (loadError) return <div role="alert" className="space-y-3 rounded-xl border border-border bg-white p-6"><h1 className="text-xl font-semibold">Saved previews are unavailable</h1><p>{loadError}</p><Button onClick={() => void loadVisualizations()}>Try again</Button></div>;
  const imageNotice = imageError ? <div role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm"><p>Some preview images are unavailable. Your project records are still saved.</p><Button size="sm" variant="outline" onClick={() => void loadVisualizations()} className="mt-2">Reload images</Button></div> : null;

  // ── PROJECT DETAIL VIEW ──
  if (view === 'detail' && activeProject) {
    const completedVizs = activeProject.visualizations.filter(
      (v) => v.status === 'completed' && v.result_image_path
    );

    return (
      <div className="max-w-5xl mx-auto">
        {imageNotice}
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={backToProjects}
            className="flex items-center gap-1.5 text-sm text-brand-brown/50 hover:text-brand-brown mb-2 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Projects
          </button>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold">{activeProject.customerName}</h1>
              {activeProject.customerAddress && (
                <p className="text-brand-brown/50">{activeProject.customerAddress}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  const firstViz = activeProject.visualizations[0];
                  const params = new URLSearchParams({
                    photo: firstViz.original_image_path,
                  });
                  if (activeProject.customerName && activeProject.customerName !== 'Untitled Project') {
                    params.set('customer', activeProject.customerName);
                  }
                  if (activeProject.customerAddress) {
                    params.set('address', activeProject.customerAddress);
                  }
                  router.push(`/visualize?${params.toString()}`);
                }}
                className="gap-2"
              >
                <Plus className="h-4 w-4" />
                Add a Visual
              </Button>
              {completedVizs.length >= 2 && (
                <Button
                  variant={compareMode ? 'default' : 'outline'}
                  onClick={() => {
                    setCompareMode(!compareMode);
                    setCompareA(null);
                    setCompareB(null);
                  }}
                  className="gap-2"
                >
                  <GitCompareArrows className="h-4 w-4" />
                  {compareMode ? 'Exit Compare' : 'Compare Products'}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Compare instructions */}
        {compareMode && (
          <div className="mb-4 rounded-lg bg-brand-peach-light border border-brand-peach/30 px-4 py-3 text-sm text-brand-brown/70">
            {!compareA
              ? 'Select the first visualization to compare'
              : !compareB
                ? 'Now select a second visualization to compare'
                : 'Drag the slider to compare the two product options'}
          </div>
        )}

        {/* Compare slider */}
        {compareMode && compareA && compareB && (
          <div className="mb-6 space-y-3">
            <BeforeAfterSlider
              beforeUrl={getImageUrl('visualizations', compareA.result_image_path!)}
              afterUrl={getImageUrl('visualizations', compareB.result_image_path!)}
            />
            <div className="flex justify-between items-center px-1">
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 rounded-full bg-brand-orange" />
                <div>
                  <p className="font-medium text-sm">{vizName(compareA)}</p>
                  <p className="text-xs text-brand-brown/50">{vizColor(compareA)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div>
                  <p className="font-medium text-sm text-right">{vizName(compareB)}</p>
                  <p className="text-xs text-brand-brown/50 text-right">{vizColor(compareB)}</p>
                </div>
                <div className="h-3 w-3 rounded-full bg-brand-brown" />
              </div>
            </div>
          </div>
        )}

        {/* Visualization grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {completedVizs.map((viz) => {
            const isSelectedA = compareA?.id === viz.id;
            const isSelectedB = compareB?.id === viz.id;
            const isCompareSelected = isSelectedA || isSelectedB;

            return (
              <button
                type="button"
                aria-label={`Open ${vizName(viz) || 'preview'}`}
                key={viz.id}
                onClick={() =>
                  compareMode
                    ? toggleCompareSelect(viz)
                    : (setShareUrl(''), setSelectedViz(viz))
                }
                className={cn(
                  'relative rounded-xl overflow-hidden cursor-pointer transition-all text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-orange',
                  compareMode && isCompareSelected
                    ? 'ring-3 ring-brand-orange shadow-lg scale-[1.02]'
                    : compareMode
                      ? 'opacity-70 hover:opacity-100'
                      : 'hover:shadow-md'
                )}
              >
                <div className="relative aspect-[4/3] bg-brand-peach-light">
                  <NextImage
                    src={getImageUrl('visualizations', viz.result_image_path!)}
                    alt={`${vizName(viz)} visualization`}
                    fill
                    className="object-cover"
                    unoptimized
                  />
                  {compareMode && isCompareSelected && (
                    <div className="absolute top-2 left-2">
                      <Badge className="bg-brand-orange text-white">
                        {isSelectedA ? 'A' : 'B'}
                      </Badge>
                    </div>
                  )}
                </div>
                <div className="p-2 bg-white">
                  <p className="font-medium text-xs truncate">{vizColor(viz)}</p>
                  <p className="text-[11px] text-brand-brown/40 truncate">{vizBrand(viz)}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Single visualization modal */}
        <Dialog open={!!selectedViz} onOpenChange={() => setSelectedViz(null)}>
          <DialogContent className="max-w-3xl p-2 sm:p-4">
            {selectedViz && selectedViz.result_image_path && (
              <div className="space-y-3">
                <BeforeAfterSlider
                  beforeUrl={getImageUrl('house-photos', selectedViz.original_image_path)}
                  afterUrl={getImageUrl('visualizations', selectedViz.result_image_path)}
                />
                {shareUrl && <div className="rounded-lg border border-brand-peach p-3"><label htmlFor="share-link" className="text-sm font-medium">Homeowner share link</label><Input id="share-link" readOnly value={shareUrl} onFocus={event => event.target.select()} className="mt-2" /><a href={shareUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-brand-orange underline">Open shared preview</a></div>}
                <div className="flex justify-between items-center px-1">
                  <div>
                    <p className="font-medium">{vizName(selectedViz)}</p>
                    <p className="text-sm text-brand-brown/50">
                      {vizBrand(selectedViz)} - {vizColor(selectedViz)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* PDF Proposal button */}
                    {canGeneratePdf(plan) ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDownloadPdf(selectedViz.id)}
                        disabled={generatingPdf}
                        className="gap-1.5"
                      >
                        {generatingPdf ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            PDF...
                          </>
                        ) : (
                          <>
                            <FileText className="h-4 w-4" />
                            PDF
                          </>
                        )}
                      </Button>
                    ) : profile?.role === 'demo' ? null : (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled
                        className="gap-1.5 text-brand-brown/40"
                        title="Upgrade to Pro for PDF proposals"
                      >
                        <FileText className="h-4 w-4" />
                        PDF
                      </Button>
                    )}

                    {/* Share button */}
                    {canShare(plan) ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleShare(selectedViz.id)}
                        disabled={sharing}
                        className="gap-1.5"
                      >
                        {copiedLink ? (
                          <>
                            <Check className="h-4 w-4 text-green-600" />
                            Copied!
                          </>
                        ) : sharing ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Sharing...
                          </>
                        ) : (
                          <>
                            <Share2 className="h-4 w-4" />
                            Share
                          </>
                        )}
                      </Button>
                    ) : profile?.role === 'demo' ? null : (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled
                        className="gap-1.5 text-brand-brown/40"
                        title="Upgrade to Pro to share visualizations"
                      >
                        <Link2 className="h-4 w-4" />
                        Share
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ── PROJECTS LIST VIEW ──
  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Visualization Gallery</h1>
        <p className="text-brand-brown/50">
          {profile?.role === 'admin' || profile?.role === 'owner'
            ? 'Roofing and siding previews for your team'
            : 'Your roofing and siding previews'}
        </p>
      </div>

      {imageNotice}
      {/* Search bar */}
      {projects.length > 0 && (
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-brand-brown/40" />
          <Input
            placeholder="Search by customer name, address, or product..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-10"
          />
        </div>
      )}

      {projects.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-brand-brown/50">
            <ImageIcon className="h-12 w-12 mb-4" />
            <p className="mb-2">No visualizations yet.</p>
            <p className="text-sm">Create your first one from the Visualize page.</p>
          </CardContent>
        </Card>
      ) : filteredProjects.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-brand-brown/50">
            <Search className="h-10 w-10 mb-3" />
            <p className="mb-1">No results for &ldquo;{searchQuery}&rdquo;</p>
            <p className="text-sm">Try a different name, address, or product.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProjects.map((project) => {
            const latestViz = project.visualizations[0];
            const vizCount = project.visualizations.length;

            return (
              <button
                type="button"
                aria-label={`Open project ${project.customerName}`}
                key={project.key}
                className="overflow-hidden rounded-xl border bg-white text-left cursor-pointer hover:shadow-md transition-shadow group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-orange"
                onClick={() => openProject(project)}
              >
                {/* Thumbnail — show up to 2 stacked images for multi-viz projects */}
                <div className="relative aspect-[4/3] bg-brand-peach-light">
                  {latestViz.result_image_path ? (
                    <NextImage
                      src={getImageUrl('visualizations', latestViz.result_image_path)}
                      alt="Latest visualization"
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    <NextImage
                      src={getImageUrl('house-photos', latestViz.original_image_path)}
                      alt="Original house"
                      fill
                      className="object-cover opacity-50"
                      unoptimized
                    />
                  )}
                  <div className="absolute top-2 right-2">
                    <Badge className="gap-1 bg-brand-brown/70 text-white">
                      <FolderOpen className="h-3 w-3" />
                      {vizCount} {vizCount === 1 ? 'viz' : 'vizs'}
                    </Badge>
                  </div>
                  {/* Stacked card effect for multi-viz projects */}
                  {vizCount > 1 && (
                    <div className="absolute -bottom-1 left-2 right-2 h-2 rounded-b-lg bg-white/50 backdrop-blur-sm border-x border-b border-brand-peach/20" />
                  )}
                </div>
                <CardContent className="p-3">
                  <p className="font-medium text-sm truncate">
                    {project.customerName}
                  </p>
                  {project.customerAddress && (
                    <p className="text-xs text-brand-brown/50 truncate">
                      {project.customerAddress}
                    </p>
                  )}
                  <div className="flex items-center justify-between mt-1.5">
                    <p className="text-xs text-brand-brown/40">
                      {new Date(project.latestDate).toLocaleDateString()}
                    </p>
                    {vizCount > 1 && (
                      <p className="text-xs text-brand-orange font-medium">
                        {vizCount} options
                      </p>
                    )}
                  </div>
                </CardContent>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
