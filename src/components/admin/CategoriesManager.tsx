"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRef } from "react";
import { GripVertical, Pencil, Trash2, FolderTree } from "lucide-react";
import {
  createCategoryAction,
  updateCategoryAction,
  deleteCategoryAction,
  reorderCategoriesAction,
} from "@/app/(admin)/admin/categories/actions";
import {
  uploadCategoryImageAction,
  removeCategoryImageAction,
} from "@/app/(admin)/admin/categories/upload-actions";
import { toast } from "@/components/ui/Toast";
import { toFa } from "@/lib/toFa";

export interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  image: string | null;
  productCount: number;
}

const field =
  "h-10 w-full rounded-lg border border-elevated bg-elevated/60 px-3 text-sm text-foreground focus:border-gold focus:outline-none";
const label = "mb-1 block text-xs text-muted";

/** Category CRUD with drag-and-drop ordering (HTML5 DnD, keyboard accessible). */
export function CategoriesManager({ categories }: { categories: CategoryNode[] }) {
  const [items, setItems] = useState(categories);
  const [editing, setEditing] = useState<CategoryNode | "new" | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const persistOrder = (ordered: CategoryNode[]) => {
    setItems(ordered);
    startTransition(async () => {
      const res = await reorderCategoriesAction(ordered.map((c) => c.id));
      if (!res.ok) {
        toast.error(res.error ?? "خطا در ذخیره ترتیب");
        setItems(categories);
      }
    });
  };

  const move = (id: string, dir: -1 | 1) => {
    const idx = items.findIndex((c) => c.id === id);
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[idx], next[target]] = [next[target], next[idx]];
    persistOrder(next);
  };

  const dropOn = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const from = items.findIndex((c) => c.id === dragId);
    const to = items.findIndex((c) => c.id === targetId);
    if (from < 0 || to < 0) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setDragId(null);
    persistOrder(next);
  };

  const remove = (c: CategoryNode) => {
    startTransition(async () => {
      const res = await deleteCategoryAction(c.id);
      if (!res.ok) toast.error(res.error ?? "خطا در حذف");
      else {
        toast.success("دسته‌بندی حذف شد");
        setItems((prev) => prev.filter((x) => x.id !== c.id && x.parentId !== c.id));
      }
    });
  };

  const roots = items.filter((c) => !c.parentId);

  return (
    <div className="space-y-4">
      <button
        onClick={() => setEditing("new")}
        className="rounded-lg bg-gold px-4 py-2 text-sm font-medium text-background hover:bg-gold-light"
      >
        + دسته‌بندی جدید
      </button>

      {items.length === 0 ? (
        <div className="rounded-xl border border-elevated bg-surface p-8 text-center text-sm text-muted">
          <FolderTree size={40} className="mx-auto mb-3 text-gold" aria-hidden />
          هنوز دسته‌بندی‌ای ثبت نشده است.
        </div>
      ) : (
        <div className="space-y-3">
          {roots.map((root) => {
            const children = items.filter((c) => c.parentId === root.id);
            return (
              <section
                key={root.id}
                draggable
                onDragStart={() => setDragId(root.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => dropOn(root.id)}
                className="rounded-xl border border-elevated bg-surface p-4"
              >
                <CategoryRow
                  node={root}
                  pending={pending}
                  onEdit={() => setEditing(root)}
                  onDelete={() => remove(root)}
                  onMoveUp={() => move(root.id, -1)}
                  onMoveDown={() => move(root.id, 1)}
                />
                {children.length > 0 && (
                  <ul className="mt-3 space-y-1.5 pr-8">
                    {children.map((child) => (
                      <li
                        key={child.id}
                        draggable
                        onDragStart={() => setDragId(child.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.stopPropagation();
                          dropOn(child.id);
                        }}
                        className="rounded-lg bg-elevated/40 px-3 py-2"
                      >
                        <CategoryRow
                          node={child}
                          pending={pending}
                          onEdit={() => setEditing(child)}
                          onDelete={() => remove(child)}
                          onMoveUp={() => move(child.id, -1)}
                          onMoveDown={() => move(child.id, 1)}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {editing && (
        <CategoryForm
          initial={editing === "new" ? null : editing}
          categories={items}
          pending={pending}
          onCancel={() => setEditing(null)}
          onSave={(input, id) => {
            startTransition(async () => {
              const res = id ? await updateCategoryAction(id, input) : await createCategoryAction(input);
              if (!res.ok) toast.error(res.error ?? "خطا در ذخیره دسته‌بندی");
              else {
                toast.success(id ? "دسته‌بندی به‌روزرسانی شد" : "دسته‌بندی ایجاد شد");
                setEditing(null);
              }
            });
          }}
        />
      )}
    </div>
  );
}

function CategoryRow({
  node,
  pending,
  onEdit,
  onDelete,
  onMoveUp,
  onMoveDown,
}: {
  node: CategoryNode;
  pending: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <GripVertical size={16} className="cursor-grab text-muted" aria-hidden />
        {node.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={node.image} alt="" className="h-8 w-8 rounded object-cover" />
        )}
        <Link href={`/category/${node.slug}`} className="font-bold text-foreground hover:text-gold">
          {node.name}
        </Link>
        <span className="text-xs text-muted">{toFa(node.productCount)} محصول</span>
      </div>
      <div className="flex items-center gap-1" aria-label={`عملیات دسته ${node.name}`}>
        <button onClick={onMoveUp} disabled={pending} aria-label="انتقال به بالا" className="rounded p-1 text-muted hover:text-gold disabled:opacity-40">
          ↑
        </button>
        <button onClick={onMoveDown} disabled={pending} aria-label="انتقال به پایین" className="rounded p-1 text-muted hover:text-gold disabled:opacity-40">
          ↓
        </button>
        <button onClick={onEdit} aria-label="ویرایش" className="rounded p-1 text-gold hover:bg-gold/10">
          <Pencil size={14} />
        </button>
        <button onClick={onDelete} disabled={pending} aria-label="حذف" className="rounded p-1 text-red-400 hover:bg-red-500/10 disabled:opacity-40">
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}

function CategoryForm({
  initial,
  categories,
  pending,
  onSave,
  onCancel,
}: {
  initial: CategoryNode | null;
  categories: CategoryNode[];
  pending: boolean;
  onSave: (input: { name: string; parentId: string | null; image: string | null }, id?: string) => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const roots = categories.filter((c) => !c.parentId && c.id !== initial?.id);

  const submit = (formData: FormData) => {
    setError(null);
    const name = String(formData.get("name") ?? "").trim();
    const parentId = String(formData.get("parentId") ?? "") || null;
    if (!name) return setError("نام دسته‌بندی را وارد کنید.");
    // Image is not part of this form; it is managed by CategoryImageUploader
    // (uploadCategoryImageAction) and must never be overwritten here.
    onSave({ name, parentId, image: null }, initial?.id);
  };

  return (
    <form action={submit} className="max-w-lg space-y-4 rounded-xl border border-gold/40 bg-surface p-5">
      <h2 className="text-sm font-bold text-gold">{initial ? `ویرایش ${initial.name}` : "دسته‌بندی جدید"}</h2>
      <div>
        <label htmlFor="c-name" className={label}>نام دسته‌بندی</label>
        <input id="c-name" name="name" defaultValue={initial?.name ?? ""} className={field} required />
      </div>
      <div>
        <label htmlFor="c-parent" className={label}>دسته والد (اختیاری)</label>
        <select id="c-parent" name="parentId" defaultValue={initial?.parentId ?? ""} className={field}>
          <option value="">— دسته اصلی —</option>
          {roots.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>
      {initial && <CategoryImageUploader node={initial} />}
      {!initial && (
        <p className="text-xs text-muted">پس از ذخیره دسته‌بندی، می‌توانید تصویر آن را آپلود کنید.</p>
      )}

      {error && <p className="text-sm text-red-500" role="alert">{error}</p>}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-lg bg-gold px-6 text-sm font-medium text-background hover:bg-gold-light disabled:opacity-50"
        >
          {pending ? "در حال ذخیره…" : "ذخیره"}
        </button>
        <button type="button" onClick={onCancel} className="h-10 rounded-lg px-4 text-sm text-muted hover:text-foreground">
          لغو
        </button>
      </div>
    </form>
  );
}

/**
 * Per-category image uploader: pick a file, it is cropped to a square webp
 * and saved as the category tile image immediately (no form submit needed).
 */
function CategoryImageUploader({ node }: { node: CategoryNode }) {
  const [imageUrl, setImageUrl] = useState<string | null>(node.image);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadCategoryImageAction(node.id, fd);
    setUploading(false);
    if (res.ok && res.url) {
      setImageUrl(res.url);
      toast.success("تصویر دسته‌بندی ذخیره شد");
    } else {
      toast.error(res.error ?? "آپلود ناموفق بود");
    }
    if (inputRef.current) inputRef.current.value = "";
  };

  const removeImage = async () => {
    setUploading(true);
    const res = await removeCategoryImageAction(node.id);
    setUploading(false);
    if (res.ok) {
      setImageUrl(null);
      toast.success("تصویر حذف شد");
    } else {
      toast.error(res.error ?? "حذف ناموفق بود");
    }
  };

  return (
    <div className="space-y-2">
      <span className={label}>تصویر کادر صفحه اصلی (۸۰۰×۸۰۰ برش مربع)</span>
      <div className="flex items-center gap-3">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt={`تصویر ${node.name}`} className="h-16 w-16 rounded-lg border border-gold/30 object-cover" />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-elevated text-muted" aria-hidden>
            <FolderTree size={20} />
          </div>
        )}
        <div className="flex flex-col gap-1">
          <label className="cursor-pointer text-sm text-gold underline">
            {uploading ? "در حال آپلود…" : imageUrl ? "تغییر تصویر" : "انتخاب تصویر"}
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => upload(e.target.files?.[0])}
              aria-label={`آپلود تصویر دسته ${node.name}`}
            />
          </label>
          {imageUrl && (
            <button type="button" onClick={removeImage} disabled={uploading} className="text-right text-xs text-red-400 hover:underline">
              حذف تصویر
            </button>
          )}
        </div>
      </div>
      <p className="text-[11px] text-muted">این تصویر در کادرهای «کیف مردانه / کیف زنانه» صفحه اصلی نمایش داده می‌شود.</p>
    </div>
  );
}
