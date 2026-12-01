"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { Trash2, ChevronRight, ChevronLeft } from "lucide-react";
import { toast } from "@/components/ui/Toast";
import { Spinner } from "@/components/ui/Spinner";
import {
  uploadGalleryImagesAction,
  updateGalleryAltAction,
  reorderGalleryAction,
  deleteGalleryImageAction,
} from "@/app/(admin)/admin/settings/gallery-actions";
import type { GalleryImage } from "@/lib/settingsShared";

const MAX_GALLERY_IMAGES = 6;

/**
 * Admin manager for the "ورنا در قاب" gallery: upload (800x800 webp crop),
 * reorder, alt text, delete. State kept in sync with server action results.
 */
export function GalleryManager({ initialImages }: { initialImages: GalleryImage[] }) {
  const [images, setImages] = useState<GalleryImage[]>(initialImages);
  const [uploading, setUploading] = useState(false);
  const [pending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (images.length >= MAX_GALLERY_IMAGES) {
      toast.error(`حداکثر ${MAX_GALLERY_IMAGES} تصویر مجاز است.`);
      return;
    }
    setUploading(true);
    const fd = new FormData();
    Array.from(files)
      .slice(0, MAX_GALLERY_IMAGES - images.length)
      .forEach((f) => fd.append("files", f));
    const res = await uploadGalleryImagesAction(fd);
    setUploading(false);
    if (res.ok && res.images) {
      setImages(res.images);
      toast.success("تصاویر آپلود شد");
    } else {
      toast.error(res.error ?? "آپلود ناموفق بود");
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const reorder = (from: number, dir: -1 | 1) => {
    const to = from + dir;
    if (to < 0 || to >= images.length) return;
    const order = images.map((_, i) => i);
    [order[from], order[to]] = [order[to], order[from]];
    startTransition(async () => {
      const res = await reorderGalleryAction(order);
      if (res.ok && res.images) setImages(res.images);
      else toast.error(res.error ?? "جابه‌جایی ناموفق بود");
    });
  };

  const saveAlt = (index: number, alt: string) => {
    const alts = images.map((img, i) => (i === index ? alt : img.alt));
    startTransition(async () => {
      const res = await updateGalleryAltAction(alts);
      if (!res.ok) toast.error(res.error ?? "ذخیره ناموفق بود");
    });
  };

  const remove = (index: number) => {
    startTransition(async () => {
      const res = await deleteGalleryImageAction(index);
      if (res.ok && res.images) {
        setImages(res.images);
        toast.success("تصویر حذف شد");
      } else {
        toast.error(res.error ?? "حذف ناموفق بود");
      }
    });
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {images.map((img, i) => (
          <div key={img.url} className="space-y-2 rounded-xl border border-elevated bg-elevated/40 p-2">
            <div className="relative aspect-square overflow-hidden rounded-lg border border-gold/20">
              <Image src={img.url} alt={img.alt || "تصویر گالری"} fill sizes="200px" className="object-cover" unoptimized={img.url.startsWith("/uploads/")} />
            </div>
            <input
              type="text"
              defaultValue={img.alt}
              placeholder="متن جایگزین (alt)"
              onBlur={(e) => {
                if (e.target.value !== img.alt) saveAlt(i, e.target.value);
              }}
              className="h-8 w-full rounded-md border border-elevated bg-surface px-2 text-xs text-foreground focus:border-gold focus:outline-none"
              aria-label={`متن جایگزین تصویر ${i + 1}`}
            />
            <div className="flex items-center justify-between">
              <div className="flex gap-1">
                <button type="button" onClick={() => reorder(i, -1)} disabled={i === 0 || pending} className="rounded p-1 text-muted hover:text-gold disabled:opacity-30" aria-label="انتقال به راست">
                  <ChevronRight size={16} aria-hidden />
                </button>
                <button type="button" onClick={() => reorder(i, 1)} disabled={i === images.length - 1 || pending} className="rounded p-1 text-muted hover:text-gold disabled:opacity-30" aria-label="انتقال به چپ">
                  <ChevronLeft size={16} aria-hidden />
                </button>
              </div>
              <button type="button" onClick={() => remove(i)} disabled={pending} className="rounded p-1 text-red-400 hover:text-red-300 disabled:opacity-30" aria-label={`حذف تصویر ${i + 1}`}>
                <Trash2 size={16} aria-hidden />
              </button>
            </div>
          </div>
        ))}

        {images.length < MAX_GALLERY_IMAGES && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void upload(e.dataTransfer.files);
            }}
            className="flex aspect-square min-h-32 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-gold/40 text-sm text-muted transition-colors hover:border-gold hover:text-gold"
          >
            {uploading ? <Spinner label="آپلود…" /> : (
              <>
                <span className="text-2xl text-gold">+</span>
                افزودن تصویر
                <span className="text-[11px]">۸۰۰×۸۰۰ · webp</span>
              </>
            )}
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => void upload(e.target.files)}
        aria-label="انتخاب فایل تصویر گالری"
      />
      <p className="text-[11px] text-muted">
        حداکثر {MAX_GALLERY_IMAGES} تصویر؛ هر تصویر به‌صورت مربع ۸۰۰×۸۰۰ برش خورده و به فرمت webp تبدیل می‌شود.
      </p>
    </div>
  );
}
