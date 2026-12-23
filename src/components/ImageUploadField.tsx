import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ImageOff, ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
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
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/pjpeg', 'image/png', 'image/x-png', 'image/webp'];
const ALLOWED_EXT_RE = /\.(jpe?g|png|webp)$/i;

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
  const [imgError, setImgError] = useState(false);

  const previewUrl = safeImageUrl(value);

  useEffect(() => {
    setImgError(false);
  }, [previewUrl]);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const typeOk = file.type ? ALLOWED_TYPES.includes(file.type.toLowerCase()) : ALLOWED_EXT_RE.test(file.name);
    if (!typeOk) {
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
      setImgError(false);
      onChange(json.url);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      setUploading(false);
    }
  };

  const isLogo = aspect === 'logo';
  const previewClass = isLogo
    ? 'h-20 w-40 rounded-xl bg-white p-2 border-[#E6C5D5]'
    : aspect === 'square'
    ? 'h-20 w-20 rounded-xl bg-[#FCE4EF] border-[#F6D5E5]'
    : 'h-20 w-32 rounded-xl bg-[#FCE4EF] border-[#F6D5E5]';

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-[#29213A]">{label}</label>
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[#E6B2CB] bg-[#FFF8FB] p-3">
        <div
          className={`${previewClass} shrink-0 overflow-hidden border flex items-center justify-center`}
        >
          {previewUrl && !imgError ? (
            <img
              src={previewUrl}
              alt={label}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className={isLogo ? 'h-full w-full object-contain' : 'h-full w-full object-cover'}
            />
          ) : previewUrl && imgError ? (
            <div className="flex flex-col items-center gap-0.5 text-rose-500">
              <ImageOff className="h-5 w-5" />
              <span className="text-[10px] font-medium">Gagal dimuat</span>
            </div>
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
                onClick={() => {
                  setImgError(false);
                  onChange('');
                }}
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
