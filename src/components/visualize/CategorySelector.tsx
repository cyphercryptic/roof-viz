'use client';

import { Card, CardContent } from '@/components/ui/card';
import { AppWindow, PanelLeft, DoorOpen, House, Rows3, Layers } from 'lucide-react';
import { ENABLED_CATEGORIES, isEnabledCategory, type ProductCategory } from '@/types';

/** What a render changes: one category, or the roof and siding together. */
export type VisualizeMode = ProductCategory | 'roof_siding';

interface CategorySelectorProps {
  selected?: VisualizeMode;
  onSelect: (mode: VisualizeMode) => void;
}

const OPTIONS: { value: VisualizeMode; label: string; description: string; icon: typeof AppWindow }[] = [
  { value: 'roofing', label: 'Roofing', description: 'Shingles, metal, tile, and roof finishes', icon: House },
  { value: 'siding', label: 'Siding', description: 'Lap, board and batten, shake, and more', icon: Rows3 },
  { value: 'roof_siding', label: 'Roof + Siding', description: 'A new roof and new siding in one image', icon: Layers },
  { value: 'window', label: 'Windows', description: 'Double-hung, casement, bay, picture, and more', icon: AppWindow },
  { value: 'sliding_glass_door', label: 'Patio Doors', description: 'Sliding, French, and multi-panel doors', icon: PanelLeft },
  { value: 'entry_door', label: 'Entry Doors', description: 'Front doors, sidelights, and transoms', icon: DoorOpen },
];

/** Modes currently offered; follows ENABLED_CATEGORIES so hidden categories stay hidden. */
export const VISUALIZE_MODES = OPTIONS.filter(({ value }) => value === 'roof_siding'
  ? (ENABLED_CATEGORIES as readonly string[]).includes('roofing') && (ENABLED_CATEGORIES as readonly string[]).includes('siding')
  : isEnabledCategory(value));

export function CategorySelector({ selected, onSelect }: CategorySelectorProps) {
  return (
    <div className="space-y-4">
      <p className="text-sm font-medium text-brand-brown/60">
        What do you want to change on this house?
      </p>
      <div className={`grid gap-2 ${VISUALIZE_MODES.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'}`}>
        {VISUALIZE_MODES.map(({ value, label, description, icon: Icon }) => (
          <button key={value} type="button" aria-pressed={selected === value} onClick={() => onSelect(value)}>
            <Card className={`h-full transition-colors hover:border-brand-orange cursor-pointer ${selected === value ? 'border-brand-orange bg-brand-peach-light ring-1 ring-brand-orange' : ''}`}>
              <CardContent className="flex flex-col items-center justify-center gap-2 p-3">
                <Icon className="h-6 w-6 text-brand-orange" />
                <div className="text-center">
                  <p className="text-sm font-semibold text-brand-brown">{label}</p>
                  <p className="text-xs text-brand-brown/50">{description}</p>
                </div>
              </CardContent>
            </Card>
          </button>
        ))}
      </div>
    </div>
  );
}
