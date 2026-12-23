import { useRef, useState, type ChangeEvent } from 'react';
import { ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import { getAuthToken } from '../lib/api';
import { safeImageUrl } from '../utils/format';

interface ImageUploadFieldProps {
  label: string;
  value?: string;
  onChange: (url: string) => void;
  onError?: (msg: string) => void;
  hint?: string;
  aspect?: 'square' | 'wide' | 'logo';
}

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

export function ImageUploadField({
  label,
  value,
  onChange,
  onError,
  hint = 'JPG, PNG, atau WebP (maks. 5 MB)',
  aspect = 'wide',
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      onError?.('Format file tidak didukung. Gunakan JPG, PNG, atau WebP.');
      return;
    }
    if (file.size > MAX_BYTES) {
      onError?.('Ukuran gambar terlalu besar. Maksimal 5 MB.');
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const token = getAuthToken();
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          dataUrl,
          filename: file.name,
        }),
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        throw new Error(json.error || 'Gagal mengunggah gambar.');
      }
      onChange(json.url);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      setUploading(false);
    }
  };

  const previewUrl = safeImageUrl(value);
  const previewClass =
    aspect === 'logo'
      ? 'h-16 w-16 rounded-full'
      : aspect === 'square'
      ? 'h-20 w-20 rounded-xl'
      : 'h-20 w-32 rounded-xl';

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-[#29213A]">{label}</label>
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[#E6B2CB] bg-[#FFF8FB] p-3">
        <div
          className={`${previewClass} shrink-0 overflow-hidden bg-[#FCE4EF] border border-[#F6D5E5] flex items-center justify-center`}
        >
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={label}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <ImagePlus className="h-5 w-5 text-[#E60073]/60" />
          )}
        </div>

        <div className="flex-1 min-w-[160px] space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleFile(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E60073] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#C20060] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {uploading ? 'Mengunggah...' : previewUrl ? 'Ganti Foto' : 'Upload Foto'}
            </button>
            {previewUrl && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-3 w-3" /> Hapus
              </button>
            )}
          </div>
          <p className="text-[11px] text-[#594A6B]">{hint}</p>
        </div>
      </div>
    </div>
  );
}
