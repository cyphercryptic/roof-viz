import { GoogleGenAI, type Part } from '@google/genai';
import type { ProductCategory } from '@/types';
import { ImageValidationError, normalizeImageBuffer } from '@/lib/image-normalization';

/**
 * One current, generally-available image model for every category. Override with
 * GEMINI_IMAGE_MODEL (e.g. gemini-3-pro-image) without a code change. The 2025
 * models this replaced (gemini-2.5-flash-image, gemini-3.1-flash-image-preview)
 * are on Google's deprecation list.
 */
export const DEFAULT_IMAGE_MODEL = 'gemini-3.1-flash-image';

const MAX_ATTEMPTS = 3;
// Three 60s attempts plus backoff fit inside the route's 240s ceiling.
const PER_ATTEMPT_TIMEOUT_MS = 60_000;

// finishReasons that mean "the model refused" — retrying with the same input won't help.
const NON_RETRYABLE_FINISH = new Set(['SAFETY', 'PROHIBITED_CONTENT', 'IMAGE_SAFETY', 'RECITATION', 'BLOCKLIST']);

/** Thrown when the model refuses the request — the route should not retry. */
export class ContentRefusedError extends Error {}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  // Retries are handled below so refusals and permanent errors never repeat.
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { retryOptions: { attempts: 1 } } });
  return client;
}

async function toImagePart(buffer: Buffer) {
  return { inlineData: { mimeType: 'image/png', data: (await normalizeImageBuffer(buffer)).toString('base64') } };
}

function isTransientError(error: unknown): boolean {
  const status = typeof error === 'object' && error !== null && 'status' in error ? Number(error.status) : undefined;
  if (status) return [408, 429, 500, 502, 503, 504].includes(status);
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  if (/\b(400|401|402|403|404|413|415|422)\b/.test(message)) return false;
  return /\b(408|429|500|502|503|504|AbortError|TimeoutError|ECONNRESET|ETIMEDOUT|unavailable|overloaded)\b|fetch failed/i.test(message);
}

/** How a product reference image is introduced to the model. */
export function referenceNote(category: ProductCategory): string {
  switch (category) {
    case 'roofing':
      return 'The next image is the exact roof product swatch. Match its color and texture on the roof only.';
    case 'siding':
      return 'The next image is the exact siding product swatch. Match its color, board profile and texture on the siding only.';
    default: {
      const target = category === 'window' ? 'window' : category === 'entry_door' ? 'entry door' : 'patio door';
      return `The next image is a ${target} style reference only. Match the style, shape and proportions; ignore reference colors. Edit only the ${target} in the FIRST source photo, using the color specified in the instructions.`;
    }
  }
}

export interface ProductReference {
  category: ProductCategory;
  image: Buffer;
}

export interface ProductVisualizationInput {
  houseImage: Buffer;
  /** Optional close-up/style references, one per product being rendered. */
  references?: ProductReference[];
  prompt: string;
}

export async function generateProductVisualization({
  houseImage, references = [], prompt,
}: ProductVisualizationInput): Promise<Buffer> {
  const model = process.env.GEMINI_IMAGE_MODEL || DEFAULT_IMAGE_MODEL;
  const parts: Part[] = [await toImagePart(houseImage)];
  for (const reference of references) {
    parts.push({ text: referenceNote(reference.category) }, await toImagePart(reference.image));
  }
  parts.push({ text: prompt });

  let lastError: Error = new Error('Image generation failed');

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await getClient().models.generateContent({
        model,
        contents: [{ role: 'user', parts }],
        config: { responseModalities: ['TEXT', 'IMAGE'], abortSignal: AbortSignal.timeout(PER_ATTEMPT_TIMEOUT_MS) },
      });
      const candidate = response.candidates?.[0];

      for (const part of candidate?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          if (part.inlineData.mimeType && !/^image\/(png|jpeg|webp)$/.test(part.inlineData.mimeType)) {
            throw new ImageValidationError('The provider did not return a supported image.');
          }
          return await normalizeImageBuffer(Buffer.from(part.inlineData.data, 'base64'), { maxBytes: 20 * 1024 * 1024, maxDimension: 4096 });
        }
      }

      // No image came back — surface why so failures are debuggable
      const blockReason = response.promptFeedback?.blockReason;
      const finishReason = candidate?.finishReason;
      const modelText = candidate?.content?.parts?.find((p) => p.text)?.text?.slice(0, 300);
      const message = [
        'The AI did not return an image',
        blockReason ? `(blocked: ${blockReason})` : finishReason && finishReason !== 'STOP' ? `(${finishReason})` : '',
        modelText ? `— model said: "${modelText}"` : '',
      ].filter(Boolean).join(' ');

      // A safety/policy refusal won't change on retry — fail fast instead of burning
      // the whole time budget re-sending the same rejected image.
      if (blockReason || (finishReason && NON_RETRYABLE_FINISH.has(finishReason))) {
        throw new ContentRefusedError(message);
      }
      throw new Error(message);
    } catch (error) {
      if (error instanceof ContentRefusedError || error instanceof ImageValidationError || !isTransientError(error)) throw error;
      lastError = error instanceof Error ? error : new Error(String(error));
    }

    if (attempt < MAX_ATTEMPTS) {
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }

  throw lastError;
}

/** Only fetch curated product assets; do not turn catalog URLs into a server-side proxy. */
export async function fetchProductReference(url: string, allowedUrls: ReadonlySet<string>): Promise<Buffer | null> {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
    const storageOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL
      ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : null;
    const isProductSwatch = parsed.origin === storageOrigin &&
      parsed.pathname.startsWith('/storage/v1/object/public/product-swatches/');
    if (!allowedUrls.has(url) && !isProductSwatch) return null;
    const response = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: 'error' });
    if (!response.ok || !/^image\/(png|jpeg|webp)(;|$)/i.test(response.headers.get('content-type') || '')) return null;
    const maxBytes = 5 * 1024 * 1024;
    if (Number(response.headers.get('content-length')) > maxBytes) return null;
    const reader = response.body?.getReader();
    if (!reader) return null;
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    return size ? await normalizeImageBuffer(Buffer.concat(chunks), { maxBytes, maxDimension: 1600 }) : null;
  } catch {
    // A missing manufacturer image must not block the text-guided render.
    return null;
  }
}
