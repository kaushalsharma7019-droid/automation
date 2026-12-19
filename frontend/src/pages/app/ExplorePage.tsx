import React, { useEffect, useState } from 'react';
import { Columns2, Search } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Badge, Button, Card, Modal, Skeleton } from '../../components/ui';

interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  group_name: string;
  is_custom: boolean;
}

interface NicheItem {
  id: string;
  category_id: string | null;
  name: string;
  description: string;
  target_audience: string;
  recommended_formats: string[];
  useful_skills: string[];
  equipment_needed: string;
  creation_difficulty: string;
  beginner_accessibility: string;
  monetization_options: string[];
  apparent_competitiveness: string;
  differentiation_opportunities: string[];
  what_to_learn_first: string[];
  data_label: string;
  source_citation: string;
}

export function ExplorePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [niches, setNiches] = useState<NicheItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    apiRequest<{ categories: Category[]; niches: NicheItem[] }>('/api/workspace/explorer')
      .then((res) => {
        setCategories(res.categories);
        setNiches(res.niches);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = niches.filter((n) => {
    const matchCat = selectedCategory === 'all' || n.category_id === selectedCategory;
    const matchQ =
      !query.trim() ||
      n.name.toLowerCase().includes(query.toLowerCase()) ||
      n.description.toLowerCase().includes(query.toLowerCase());
    return matchCat && matchQ;
  });

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev,
    );
  };

  const comparedNiches = niches.filter((n) => compareIds.includes(n.id));

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid md:grid-cols-2 gap-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge tone="warning">AI-suggested starter catalog</Badge>
            <Badge tone="neutral">Milestone 2 Preview</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Explore fields & niches</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Starter data loaded from your database. Custom categories and full AI top-5/top-10 analysis land in Milestone 2.
          </p>
        </div>
        {compareIds.length >= 2 && (
          <Button onClick={() => setCompareOpen(true)}>
            <Columns2 className="h-4 w-4" /> Compare ({compareIds.length})
          </Button>
        )}
      </div>

      {/* Search & Category Chips */}
      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search starter niches…"
            className="w-full rounded-control border border-line bg-surface pl-9 pr-3 py-2 text-sm text-ink focus:border-primary"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-full border text-xs font-medium transition-colors ${
              selectedCategory === 'all' ? 'bg-primary text-white border-primary' : 'bg-surface border-line text-ink-secondary hover:text-ink'
            }`}
          >
            All categories ({categories.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-full border text-xs font-medium transition-colors ${
                selectedCategory === cat.id ? 'bg-primary text-white border-primary' : 'bg-surface border-line text-ink-secondary hover:text-ink'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Niche Cards */}
      <div className="grid md:grid-cols-2 gap-5">
        {filtered.map((n) => {
          const isSelected = compareIds.includes(n.id);
          return (
            <Card key={n.id} className={`space-y-4 ${isSelected ? 'border-primary ring-1 ring-primary/20' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Badge tone="warning" className="mb-1.5">
                    {n.data_label === 'verified_market' ? 'Verified market data' : 'AI suggestion'}
                  </Badge>
                  <h2 className="text-base font-semibold text-ink">{n.name}</h2>
                  <p className="text-xs text-ink-secondary mt-1 leading-relaxed">{n.description}</p>
                </div>
                <Button
                  size="sm"
                  variant={isSelected ? 'primary' : 'outline'}
                  onClick={() => toggleCompare(n.id)}
                >
                  {isSelected ? 'Selected' : 'Compare'}
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-control bg-canvas p-2.5 border border-line">
                  <span className="text-ink-muted block">Difficulty</span>
                  <span className="font-medium text-ink capitalize">{n.creation_difficulty}</span>
                </div>
                <div className="rounded-control bg-canvas p-2.5 border border-line">
                  <span className="text-ink-muted block">Equipment</span>
                  <span className="font-medium text-ink">{n.equipment_needed}</span>
                </div>
              </div>
              <p className="text-xs text-ink-secondary">
                <strong className="text-ink">Audience:</strong> {n.target_audience}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {n.recommended_formats.map((f) => (
                  <Badge key={f} tone="secondary">{f}</Badge>
                ))}
              </div>
              <p className="text-[11px] text-ink-muted border-t border-line pt-2">{n.source_citation}</p>
            </Card>
          );
        })}
      </div>

      <Modal open={compareOpen} onClose={() => setCompareOpen(false)} title="Side-by-side niche comparison">
        <div className="space-y-4">
          {comparedNiches.map((n) => (
            <div key={n.id} className="rounded-control border border-line bg-canvas/50 p-3.5 space-y-1.5 text-xs">
              <p className="text-sm font-semibold text-ink">{n.name}</p>
              <p><strong>Difficulty:</strong> {n.creation_difficulty} · <strong>Competitiveness:</strong> {n.apparent_competitiveness}</p>
              <p><strong>Equipment:</strong> {n.equipment_needed}</p>
              <p><strong>What to learn first:</strong> {n.what_to_learn_first.join(', ')}</p>
              <p><strong>Differentiation:</strong> {n.differentiation_opportunities.join(' · ')}</p>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
