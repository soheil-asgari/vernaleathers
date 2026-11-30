/** Column schema shared by template generation, parsing and export. */

export const GENDER_MAP: Record<string, "MEN" | "WOMEN" | "UNISEX"> = {
  "مرد": "MEN",
  "مردانه": "MEN",
  "men": "MEN",
  "m": "MEN",
  "زن": "WOMEN",
  "زنانه": "WOMEN",
  "women": "WOMEN",
  "f": "WOMEN",
  "یونیسکس": "UNISEX",
  "هر دو": "UNISEX",
  "unisex": "UNISEX",
  "u": "UNISEX",
};

export interface ImportColumn {
  key: string;
  header: string; // English header used in the file
  label: string; // Persian label for UI
  required: boolean;
  example: string;
}

export const IMPORT_COLUMNS: ImportColumn[] = [
  { key: "sku", header: "sku", label: "کد محصول", required: true, example: "VB-1001" },
  { key: "name", header: "name", label: "نام", required: true, example: "کیف چرم دستی مدل رزا" },
  { key: "slug", header: "slug", label: "اسلاگ (اختیاری)", required: false, example: "rosa-leather-handbag" },
  { key: "category", header: "category", label: "دسته‌بندی", required: true, example: "کیف دستی زنانه" },
  { key: "gender", header: "gender", label: "جنسیت (مرد/زن/یونیسکس)", required: true, example: "زن" },
  { key: "price", header: "price", label: "قیمت (تومان)", required: true, example: "1,250,000" },
  { key: "compare_price", header: "compare_price", label: "قیمت قبل (اختیاری)", required: false, example: "1,500,000" },
  { key: "stock", header: "stock", label: "موجودی", required: true, example: "12" },
  { key: "color", header: "color", label: "رنگ", required: true, example: "قهوه‌ای" },
  { key: "material", header: "material", label: "جنس", required: true, example: "چرم طبیعی گاوی" },
  { key: "dimensions", header: "dimensions", label: "ابعاد", required: true, example: "۲۸×۲۰×۱۰ سانتی‌متر" },
  { key: "weight", header: "weight", label: "وزن (گرم)", required: false, example: "650" },
  { key: "short_description", header: "short_description", label: "توضیح کوتاه", required: true, example: "کیف دستی زنانه از چرم طبیعی با دوخت دست." },
  { key: "description", header: "description", label: "توضیحات", required: true, example: "کیف دستی رزا از چرم طبیعی گاوی با آستر پارچه‌ای…؛ برای اطلاعات بیشتر با ما تماس بگیرید." },
  { key: "image_urls", header: "image_urls", label: "آدرس تصاویر (با کاما)", required: false, example: "https://example.com/a.jpg, https://example.com/b.jpg" },
  { key: "is_active", header: "is_active", label: "فعال (بله/خیر)", required: false, example: "بله" },
  { key: "is_featured", header: "is_featured", label: "ویژه (بله/خیر)", required: false, example: "خیر" },
];

export const IMPORT_HEADERS = IMPORT_COLUMNS.map((c) => c.header);

export type ImportMode = "FULL" | "PRICE_STOCK";

export interface RawRow {
  rowNumber: number; // 1-based sheet row (including header)
  cells: Record<string, string>; // raw trimmed cell text by column key
}

export interface ParsedRow {
  rowNumber: number;
  mode: ImportMode;
  sku: string;
  name?: string;
  slug?: string;
  category?: string;
  gender?: "MEN" | "WOMEN" | "UNISEX";
  price?: number;
  comparePrice?: number | null;
  stock?: number;
  color?: string;
  material?: string;
  dimensions?: string;
  weight?: number | null;
  shortDescription?: string;
  description?: string;
  imageUrls: string[];
  isActive: boolean;
  isFeatured: boolean;
  errors: string[]; // Persian, per-row
}

