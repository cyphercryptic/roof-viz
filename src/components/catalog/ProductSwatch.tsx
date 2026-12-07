'use client';

import { useState } from 'react';
import Image from 'next/image';
import { getProductImageUrl } from '@/lib/product-images';
import type { ProductCategory } from '@/types';
import { getFrameGradient } from '@/lib/frame-colors';
import { getShingleGradient } from '@/lib/shingle-colors';

interface ProductSwatchProps {
  category?: ProductCategory;
  brand: string;
  line: string;
  color: string;
  /** Optional override URL (e.g. custom product swatch uploaded by admin) */
  swatchUrl?: string | null;
  className?: string;
  /** Override sizes hint for Next.js Image optimization */
  sizes?: string;
  /** Approximate product color (siding catalog) used when no photo exists. */
  hex?: string | null;
}

/** Solid siding color with faint horizontal course lines. */
function sidingBackground(hex: string | null | undefined, color: string): string {
  const base = hex || null;
  const lines = 'repeating-linear-gradient(180deg, transparent 0 5px, rgba(0,0,0,0.14) 5px 6px)';
  return base ? `${lines}, ${base}` : `${lines}, ${getFrameGradient(color)}`;
}

/**
 * Renders a product swatch — tries to load the actual manufacturer photo first,
 * falls back to the CSS gradient swatch if the image fails or isn't available.
 */
export function ProductSwatch({ category = 'roofing', brand, line, color, swatchUrl, className = '', sizes = '(max-width: 768px) 96px, 128px', hex }: ProductSwatchProps) {
  const catalogImageUrl = category === 'roofing' ? getProductImageUrl(brand, line, color) : null;
  const imageUrl = swatchUrl || catalogImageUrl;
  const [imgFailed, setImgFailed] = useState(false);

  const gradient = category === 'roofing'
    ? getShingleGradient(color)
    : category === 'siding' ? sidingBackground(hex, color) : getFrameGradient(color);

  if (imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        {/* Gradient background shows while image loads */}
        <div className="absolute inset-0" style={{ background: gradient }} />
        <Image
          src={imageUrl}
          alt={`${brand} ${line} - ${color}`}
          fill
          sizes={sizes}
          className="object-cover"
          quality={85}
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <div className="absolute inset-0" style={{ background: gradient }} />
      {/* Texture overlay to simulate shingle granule texture */}
      {category === 'roofing' && <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='6' height='6' viewBox='0 0 6 6' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23000' fill-opacity='0.15'%3E%3Cpath d='M5 0h1L0 5V4zM6 5v1H5z'/%3E%3C/g%3E%3C/svg%3E")`,
        }}
      />}
    </div>
  );
}
