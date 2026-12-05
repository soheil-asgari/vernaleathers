import { PrismaClient } from "@prisma/client";
import { Gender } from "../src/lib/constants";

const prisma = new PrismaClient();

interface SeedProduct {
  sku: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  price: number;
  compareAtPrice?: number;
  gender: Gender;
  category: string; // subcategory slug
  material: string;
  color: string;
  dimensions: string;
  weight?: number;
  isFeatured?: boolean;
  variants: { color: string; sku: string; stock: number; priceOverride?: number }[];
}

const categories: {
  name: string;
  slug: string;
  children: { name: string; slug: string }[];
}[] = [
  {
    name: "کیف مردانه",
    slug: "mens-bags",
    children: [
      { name: "کیف دوشی مردانه", slug: "mens-shoulder" },
      { name: "کوله پشتی مردانه", slug: "mens-backpack" },
      { name: "کیف لپ‌تاپ", slug: "mens-laptop" },
      { name: "کیف اداری", slug: "mens-office" },
      { name: "کیف پول مردانه", slug: "mens-wallet" },
      { name: "کمربند چرم مردانه", slug: "mens-belt" },
    ],
  },
  {
    name: "کیف زنانه",
    slug: "womens-bags",
    children: [
      { name: "کیف دستی زنانه", slug: "womens-handbag" },
      { name: "کیف دوشی زنانه", slug: "womens-shoulder" },
      { name: "کوله پشتی زنانه", slug: "womens-backpack" },
      { name: "کیف پول زنانه", slug: "womens-wallet" },
    ],
  },
];

const products: SeedProduct[] = [
  // ---- Men's ----
  {
    sku: "VRN-M-001",
    name: "کیف دوشی چرم طبیعی مردانه مدل آرش",
    slug: "kish-doshi-mardane-arash",
    shortDescription: "کیف دوشی چرم گاوی با آستر پارچه‌ای و دوخت دست، مناسب استفاده روزمره.",
    description:
      "کیف دوشی آرش از چرم طبیعی گاوی با کیفیت درجه یک تولید شده و به‌صورت دست دوخت می‌شود. این کیف دارای یک محفظه اصلی جادار، جیب داخلی زیپ‌دار برای اسناد مهم و بند تنظیم‌شونده است. طراحی مینیمال و رنگ قهوه‌ای ر万元 آن با استایل رسمی و اسپرت هماهنگ است.",
    price: 2450000,
    compareAtPrice: 2900000,
    gender: Gender.MEN,
    category: "mens-shoulder",
    material: "چرم طبیعی گاوی",
    color: "قهوه‌ای رومی",
    dimensions: "۲۸ × ۲۲ × ۸ سانتی‌متر",
    weight: 650,
    isFeatured: true,
    variants: [
      { color: "قهوه‌ای رومی", sku: "VRN-M-001-BR", stock: 12 },
      { color: "مشکی", sku: "VRN-M-001-BK", stock: 8 },
    ],
  },
  {
    sku: "VRN-M-002",
    name: "کیف دوشی چرم مردانه مدل سام",
    slug: "kish-doshi-mardane-sam",
    shortDescription: "کیف دوشی جمع‌وجور با بدنه چرم طبیعی و زیپ مخفی.",
    description:
      "کیف دوشی سام انتخابی مناسب آقایانی است که کیفی سبک و کم‌حجم برای تلفن همراه، کیف پول و کلید می‌خواهند. بدنه از چرم طبیعی گاوی، زیپ از نوع YKK و آستر از پارچه ضدآب است.",
    price: 1850000,
    gender: Gender.MEN,
    category: "mens-shoulder",
    material: "چرم طبیعی گاوی",
    color: "مشکی",
    dimensions: "۲۲ × ۱۶ × ۶ سانتی‌متر",
    weight: 420,
    variants: [{ color: "مشکی", sku: "VRN-M-002-BK", stock: 15 }],
  },
  {
    sku: "VRN-M-003",
    name: "کوله پشتی چرم مردانه مدل داریوش",
    slug: "kole-poshti-mardane-dariush",
    shortDescription: "کوله پشتی چرم طبیعی با محفظه مخصوص لپ‌تاپ ۱۵ اینچ.",
    description:
      "کوله داریوش ترکیبی از اصالت چرم و کاربردی بودن مدرن است. محفظه داخلی ضدضربه برای لپ‌تاپ تا ۱۵ اینچ، جیب پشتی ضدسرقت و بندهای ارگونومیک پدینگ‌دار از ویژگی‌های آن است.",
    price: 4200000,
    compareAtPrice: 4800000,
    gender: Gender.MEN,
    category: "mens-backpack",
    material: "چرم طبیعی گاوی",
    color: "قهوه‌ای تیره",
    dimensions: "۴۲ × ۳۰ × ۱۲ سانتی‌متر",
    weight: 1100,
    isFeatured: true,
    variants: [
      { color: "قهوه‌ای تیره", sku: "VRN-M-003-BR", stock: 6 },
      { color: "مشکی", sku: "VRN-M-003-BK", stock: 9 },
    ],
  },
  {
    sku: "VRN-M-004",
    name: "کوله پشتی چرم مدل کوروش",
    slug: "kole-poshti-mardane-cyrus",
    shortDescription: "کوله پشتی چرم جمع‌وجور برای استفاده شهری و سفرهای کوتاه.",
    description:
      "کوله کوروش با گنجایش مناسب برای وسایل روزانه، گزینه‌ای شیک برای محیط کار و دانشگاه است. دارای جیب کناری زیپ‌دار و حلقه اتصال به چمدان.",
    price: 3600000,
    gender: Gender.MEN,
    category: "mens-backpack",
    material: "چرم طبیعی گاوی",
    color: "عسلی",
    dimensions: "۳۸ × ۲۸ × ۱۱ سانتی‌متر",
    weight: 950,
    variants: [{ color: "عسلی", sku: "VRN-M-004-HN", stock: 7 }],
  },
  {
    sku: "VRN-M-005",
    name: "کیف لپ‌تاپ چرم مردانه مدل پارس",
    slug: "kish-laptop-mardane-pars",
    shortDescription: "کیف لپ‌تاپ چرم طبیعی با محفظه تا ۱۵.۶ اینچ و بند دوشی.",
    description:
      "کیف پارس برای آقایانِ محیط کار طراحی شده است. بدنه چرم طبیعی، محفظه داخلی ضدضربه برای لپ‌تاپ ۱۵.۶ اینچ، جیب‌های سازمان‌دهنده برای اسناد و شارژر، و بند دوشی قابل تنظیم.",
    price: 3350000,
    gender: Gender.MEN,
    category: "mens-laptop",
    material: "چرم طبیعی گاوی",
    color: "مشکی",
    dimensions: "۴۰ × ۳۰ × ۸ سانتی‌متر",
    weight: 880,
    variants: [
      { color: "مشکی", sku: "VRN-M-005-BK", stock: 10 },
      { color: "قهوه‌ای", sku: "VRN-M-005-BR", stock: 5, priceOverride: 3450000 },
    ],
  },
  {
    sku: "VRN-M-006",
    name: "کیف لپ‌تاپ چرم مدل هخامنش",
    slug: "kish-laptop-mardane-hakhamanesh",
    shortDescription: "کیف لپ‌تاپ رسمی با قفل مغناطیسی و طراحی کلاسیک.",
    description:
      "کیف هخامنش با طراحی کلاسیک و بند دسته، مناسب جلسات کاری و رسمی است. بدنه از چرم طبیعی و درزهای دوخت دست است.",
    price: 3800000,
    gender: Gender.MEN,
    category: "mens-laptop",
    material: "چرم طبیعی گاوی",
    color: "قهوه‌ای رومی",
    dimensions: "۳۹ × ۲۹ × ۷ سانتی‌متر",
    weight: 820,
    variants: [{ color: "قهوه‌ای رومی", sku: "VRN-M-006-BR", stock: 4 }],
  },
  {
    sku: "VRN-M-007",
    name: "کیف اداری چرم مردانه مدل اسفندیار",
    slug: "kish-edari-mardane-esfandiar",
    shortDescription: "کیف اداری چرم طبیعی با محفظه اسناد A4.",
    description:
      "کیف اداری اسفندیار برای مدیران و آقایانِ شاغل طراحی شده است. محفظه اصلی با گنجایش اسناد A4، جیب مخصوص تبلت، بند دسته محکم و قفل زیپ دوردوخت.",
    price: 4500000,
    compareAtPrice: 5100000,
    gender: Gender.MEN,
    category: "mens-office",
    material: "چرم طبیعی گاوی",
    color: "مشکی",
    dimensions: "۳۸ × ۲۸ × ۱۰ سانتی‌متر",
    weight: 960,
    isFeatured: true,
    variants: [{ color: "مشکی", sku: "VRN-M-007-BK", stock: 6 }],
  },
  {
    sku: "VRN-M-008",
    name: "کیف پول چرم مردانه مدل برندا",
    slug: "kish-pol-mardane-beranda",
    shortDescription: "کیف پول کوتاه چرم طبیعی با محفظه کارت و اسکناس.",
    description:
      "کیف پول برندا با ابعاد کوتاه، در جیب جا می‌شود و دارای ۶ محفظه کارت، دو محفظه اسکناس و جیب سکه زیپ‌دار است.",
    price: 890000,
    gender: Gender.MEN,
    category: "mens-wallet",
    material: "چرم طبیعی گاوی",
    color: "قهوه‌ای",
    dimensions: "۱۱ × ۹ × ۲ سانتی‌متر",
    weight: 120,
    variants: [
      { color: "قهوه‌ای", sku: "VRN-M-008-BR", stock: 20 },
      { color: "مشکی", sku: "VRN-M-008-BK", stock: 18 },
    ],
  },
  {
    sku: "VRN-M-009",
    name: "کیف پول چرم مردانه مدل راستین",
    slug: "kish-pol-mardane-rastin",
    shortDescription: "کیف پول بلند چرم با دوخت دست و بدنه یک‌تکه.",
    description:
      "کیف راستین از یک قطعه چرم یک‌تکه و به‌صورت دست‌دوز تولید می‌شود. دارای ۸ محفظه کارت و دو محفظه اسکناس بلند.",
    price: 1150000,
    gender: Gender.MEN,
    category: "mens-wallet",
    material: "چرم طبیعی گاوی",
    color: "عسلی",
    dimensions: "۱۸ × ۹ × ۲ سانتی‌متر",
    weight: 150,
    variants: [{ color: "عسلی", sku: "VRN-M-009-HN", stock: 14 }],
  },
  // ---- Women's ----
  {
    sku: "VRN-W-001",
    name: "کیف دستی چرم زنانه مدل گلنار",
    slug: "kish-dasti-zanane-golnar",
    shortDescription: "کیف دستی چرم طبیعی با زنجیر طلایی و بست مغناطیسی.",
    description:
      "کیف دستی گلنار با طراحی لطیف و زنجیر طلایی، مناسب مهمانی و استفاده روزمره است. آستر پارچه‌ای و یک جیب داخلی زیپ‌دار دارد.",
    price: 2250000,
    compareAtPrice: 2650000,
    gender: Gender.WOMEN,
    category: "womens-handbag",
    material: "چرم طبیعی گاوی",
    color: "کرم",
    dimensions: "۲۴ × ۱۸ × ۹ سانتی‌متر",
    weight: 540,
    isFeatured: true,
    variants: [
      { color: "کرم", sku: "VRN-W-001-CR", stock: 9 },
      { color: "مشکی", sku: "VRN-W-001-BK", stock: 11 },
    ],
  },
  {
    sku: "VRN-W-002",
    name: "کیف دستی چرم زنانه مدل مهتاب",
    slug: "kish-dasti-zanane-mahtab",
    shortDescription: "کیف دستی جمع‌وجور چرم با فرم نیم‌دایره.",
    description:
      "کیف مهتاب با فرم نیم‌دایره و دسته کوتاه، انتخابی شیک برای قرارهای رسمی است. بدنه چرم طبیعی و آستر ساتن دارد.",
    price: 1980000,
    gender: Gender.WOMEN,
    category: "womens-handbag",
    material: "چرم طبیعی گاوی",
    color: "زرشکی",
    dimensions: "۲۲ × ۱۵ × ۸ سانتی‌متر",
    weight: 460,
    variants: [{ color: "زرشکی", sku: "VRN-W-002-RD", stock: 7 }],
  },
  {
    sku: "VRN-W-003",
    name: "کیف دستی چرم زنانه مدل پرنیان",
    slug: "kish-dasti-zanane-parnian",
    shortDescription: "کیف دستی چرم با جزئیات بافت دستی.",
    description:
      "کیف پرنیان با بخش بافته‌شده به‌صورت دستی و بدنه چرم طبیعی، ظاهری خاص و منحصربه‌فرد دارد.",
    price: 2750000,
    gender: Gender.WOMEN,
    category: "womens-handbag",
    material: "چرم طبیعی گاوی",
    color: "قهوه‌ای روشن",
    dimensions: "۲۶ × ۱۹ × ۱۰ سانتی‌متر",
    weight: 600,
    variants: [{ color: "قهوه‌ای روشن", sku: "VRN-W-003-LB", stock: 5 }],
  },
  {
    sku: "VRN-W-004",
    name: "کیف دوشی چرم زنانه مدل شمیم",
    slug: "kish-doshi-zanane-shamim",
    shortDescription: "کیف دوشی چرم با بند تنظیم‌شونده و بدنه جادار.",
    description:
      "کیف شمیم با بدنه جادار و بند دوشی تنظیم‌شونده، مناسب استفاده روزمره، خرید و محل کار است. دو جیب داخلی و یک جیب زیپ پشتی دارد.",
    price: 2350000,
    gender: Gender.WOMEN,
    category: "womens-shoulder",
    material: "چرم طبیعی گاوی",
    color: "مشکی",
    dimensions: "۲۷ × ۲۰ × ۱۰ سانتی‌متر",
    weight: 620,
    isFeatured: true,
    variants: [
      { color: "مشکی", sku: "VRN-W-004-BK", stock: 10 },
      { color: "کرم", sku: "VRN-W-004-CR", stock: 6 },
    ],
  },
  {
    sku: "VRN-W-005",
    name: "کیف دوشی چرم زنانه مدل آوا",
    slug: "kish-doshi-zanane-ava",
    shortDescription: "کیف دوشی کوچک چرم برای ضروریات روزانه.",
    description:
      "کیف آوا جمع‌وجور است و فضای کافی برای موبایل، کیف پول کوچک، کلید و لوازم آرایشی دارد. زیپ YKK و آستر ضدآب.",
    price: 1750000,
    gender: Gender.WOMEN,
    category: "womens-shoulder",
    material: "چرم طبیعی گاوی",
    color: "صورتی پاستلی",
    dimensions: "۲۱ × ۱۵ × ۷ سانتی‌متر",
    weight: 380,
    variants: [{ color: "صورتی پاستلی", sku: "VRN-W-005-PK", stock: 8 }],
  },
  {
    sku: "VRN-W-006",
    name: "کیف دوشی چرم زنانه مدل ترمه",
    slug: "kish-doshi-zanane-termeh",
    shortDescription: "کیف دوشی چرم با الگوی الهام‌گرفته از ترمه ایرانی.",
    description:
      "کیف ترامه با نقش‌ونگار حکاکی‌شده الهام‌گرفته از طرح ترمه ایرانی، ترکیبی از سنت و مدرنیته است.",
    price: 2650000,
    compareAtPrice: 3100000,
    gender: Gender.WOMEN,
    category: "womens-shoulder",
    material: "چرم طبیعی گاوی",
    color: "نیلی",
    dimensions: "۲۵ × ۱۸ × ۹ سانتی‌متر",
    weight: 560,
    variants: [{ color: "نیلی", sku: "VRN-W-006-NL", stock: 6 }],
  },
  {
    sku: "VRN-W-007",
    name: "کوله پشتی چرم زنانه مدل یاسمین",
    slug: "kole-poshti-zanane-yasmin",
    shortDescription: "کوله پشتی چرم زنانه با بندهای باریک و طراحی لطیف.",
    description:
      "کوله یاسمین با ابعاد متوسط و بندهای باریک پدینگ‌دار، برای استفاده روزمره و دانشگاه مناسب است. محفظه اصلی جادار و جیب پشتی مخفی دارد.",
    price: 2950000,
    gender: Gender.WOMEN,
    category: "womens-backpack",
    material: "چرم طبیعی گاوی",
    color: "کرم",
    dimensions: "۳۲ × ۲۶ × ۱۱ سانتی‌متر",
    weight: 780,
    isFeatured: true,
    variants: [
      { color: "کرم", sku: "VRN-W-007-CR", stock: 8 },
      { color: "مشکی", sku: "VRN-W-007-BK", stock: 7 },
    ],
  },
  {
    sku: "VRN-W-008",
    name: "کوله پشتی چرم زنانه مدل ریحانه",
    slug: "kole-poshti-zanane-reyhane",
    shortDescription: "کوله پشتی چرم کوچک با فرم مینیمال.",
    description:
      "کوله ریحانه با فرم مینیمال و گنجایش سبک، مناسب پیاده‌روی‌های شهری و سفرهای کوتاه است.",
    price: 2500000,
    gender: Gender.WOMEN,
    category: "womens-backpack",
    material: "چرم طبیعی گاوی",
    color: "قهوه‌ای روشن",
    dimensions: "۲۸ × ۲۲ × ۱۰ سانتی‌متر",
    weight: 650,
    variants: [{ color: "قهوه‌ای روشن", sku: "VRN-W-008-LB", stock: 9 }],
  },
  {
    sku: "VRN-W-009",
    name: "کیف پول چرم زنانه مدل نگار",
    slug: "kish-pol-zanane-negar",
    shortDescription: "کیف پول بلند چرم با ۱۰ محفظه کارت.",
    description:
      "کیف نگار با فرم بلند، ۱۰ محفظه کارت، دو محفظه اسکناس و جیب سکه زیپ‌دار، همه ضروریات را یک‌جا نگه می‌دارد.",
    price: 1250000,
    gender: Gender.WOMEN,
    category: "womens-wallet",
    material: "چرم طبیعی گاوی",
    color: "مشکی",
    dimensions: "۱۹ × ۱۰ × ۲ سانتی‌متر",
    weight: 180,
    variants: [
      { color: "مشکی", sku: "VRN-W-009-BK", stock: 16 },
      { color: "زرشکی", sku: "VRN-W-009-RD", stock: 12 },
    ],
  },
  {
    sku: "VRN-W-010",
    name: "کیف پول چرم زنانه مدل سپیده",
    slug: "kish-pol-zanane-sepideh",
    shortDescription: "کیف پول کوتاه چرم با بست مغناطیسی و زنجیر.",
    description:
      "کیف سپیده با ابعاد کوتاه و زنجیر کوچک، در کیف‌های کوچک هم جا می‌شود. بست مغناطیسی و ۶ محفظه کارت دارد.",
    price: 950000,
    gender: Gender.WOMEN,
    category: "womens-wallet",
    material: "چرم طبیعی گاوی",
    color: "کرم",
    dimensions: "۱۲ × ۹ × ۲ سانتی‌متر",
    weight: 130,
    variants: [{ color: "کرم", sku: "VRN-W-010-CR", stock: 15 }],
  },
  // ---- Unisex ----
  {
    sku: "VRN-U-001",
    name: "کیف دوشی چرم مدل سیمرغ (یونیسکس)",
    slug: "kish-doshi-unisex-simorgh",
    shortDescription: "کیف دوشی چرم با طراحی یونیسکس و بند قابل تنظیم.",
    description:
      "کیف سیمرغ با طراحی خنثی و مینیمال، مناسب هر دو جنسیت است. بدنه چرم طبیعی، بند تنظیم‌شونده و محفظه اصلی جادار.",
    price: 2150000,
    gender: Gender.UNISEX,
    category: "mens-shoulder",
    material: "چرم طبیعی گاوی",
    color: "قهوه‌ای تیره",
    dimensions: "۲۶ × ۱۹ × ۸ سانتی‌متر",
    weight: 520,
    variants: [
      { color: "قهوه‌ای تیره", sku: "VRN-U-001-BR", stock: 11 },
      { color: "مشکی", sku: "VRN-U-001-BK", stock: 9 },
    ],
  },
  {
    sku: "VRN-U-002",
    name: "کیف پول چرم مدل کاشی (یونیسکس)",
    slug: "kish-pol-unisex-kashi",
    shortDescription: "کیف پول چرم با طراحی خنثی و بدنه یک‌تکه.",
    description:
      "کیف کاشی با طراحی خنثی، مناسب هر دو جنسیت است. بدنه یک‌تکه چرم طبیعی و ۸ محفظه کارت دارد.",
    price: 1050000,
    gender: Gender.UNISEX,
    category: "mens-wallet",
    material: "چرم طبیعی گاوی",
    color: "عسلی",
    dimensions: "۱۵ × ۹ × ۲ سانتی‌متر",
    weight: 140,
    variants: [{ color: "عسلی", sku: "VRN-U-002-HN", stock: 17 }],
  },
  {
    sku: "VRN-U-003",
    name: "کوله پشتی چرم مدل البرز (یونیسکس)",
    slug: "kole-poshti-unisex-alborz",
    shortDescription: "کوله پشتی چرم یونیسکس با محفظه لپ‌تاپ تا ۱۴ اینچ.",
    description:
      "کوله البرز با طراحی خنثی و محفظه داخلی ضدضربه برای لپ‌تاپ تا ۱۴ اینچ، مناسب محیط کار و سفر است.",
    price: 3850000,
    compareAtPrice: 4300000,
    gender: Gender.UNISEX,
    category: "mens-backpack",
    material: "چرم طبیعی گاوی",
    color: "قهوه‌ای رومی",
    dimensions: "۴۰ × ۲۸ × ۱۲ سانتی‌متر",
    weight: 1000,
    variants: [{ color: "قهوه‌ای رومی", sku: "VRN-U-003-BR", stock: 5 }],
  },
  {
    sku: "VRN-W-011",
    name: "کیف دوشی چرم زنانه مدل سارا",
    slug: "kish-doshi-zanane-sara",
    shortDescription: "کیف دوشی چرم با بند زنجیری و بدنه جمع‌وجور.",
    description:
      "کیف سارا با بند زنجیری ظریف و بدنه چرم طبیعی، مناسب مهمانی و بیرون رفتن‌های شبانه است. یک جیب داخلی زیپ‌دار و آستر ساتن دارد.",
    price: 2100000,
    gender: Gender.WOMEN,
    category: "womens-shoulder",
    material: "چرم طبیعی گاوی",
    color: "زرشکی",
    dimensions: "۲۳ × ۱۶ × ۸ سانتی‌متر",
    weight: 480,
    variants: [{ color: "زرشکی", sku: "VRN-W-011-RD", stock: 10 }],
  },
  {
    sku: "VRN-U-004",
    name: "کیف لپ‌تاپ چرم مدل تیسفون (یونیسکس)",
    slug: "kish-laptop-unisex-tesifoon",
    shortDescription: "کیف لپ‌تاپ چرم با طراحی خنثی و بند دوشی.",
    description:
      "کیف تیسفون با طراحی خنثی، محفظه ضدضربه لپ‌تاپ تا ۱۵ اینچ و جیب‌های سازمان‌دهنده، مناسب هر دو جنسیت است.",
    price: 3450000,
    gender: Gender.UNISEX,
    category: "mens-laptop",
    material: "چرم طبیعی گاوی",
    color: "مشکی",
    dimensions: "۳۹ × ۲۹ × ۸ سانتی‌متر",
    weight: 850,
    variants: [{ color: "مشکی", sku: "VRN-U-004-BK", stock: 7 }],
  },
];

async function main() {
  console.log("Seeding database...");

  // Create category tree.
  const catMap = new Map<string, string>();
  let sortOrder = 0;
  for (const group of categories) {
    const parent = await prisma.category.upsert({
      where: { slug: group.slug },
      update: { name: group.name },
      create: { name: group.name, slug: group.slug, sortOrder: sortOrder++ },
    });
    for (const child of group.children) {
      const sub = await prisma.category.upsert({
        where: { slug: child.slug },
        update: { name: child.name, parentId: parent.id },
        create: {
          name: child.name,
          slug: child.slug,
          parentId: parent.id,
          sortOrder: sortOrder++,
        },
      });
      catMap.set(child.slug, sub.id);
    }
  }

  // Create products.
  for (const p of products) {
    const categoryId = catMap.get(p.category);
    if (!categoryId) throw new Error(`Unknown category slug: ${p.category}`);

    await prisma.product.upsert({
      where: { sku: p.sku },
      update: {},
      create: {
        sku: p.sku,
        name: p.name,
        slug: p.slug,
        description: p.description,
        shortDescription: p.shortDescription,
        price: p.price,
        compareAtPrice: p.compareAtPrice,
        gender: p.gender,
        categoryId,
        material: p.material,
        color: p.color,
        dimensions: p.dimensions,
        weight: p.weight,
        isActive: true,
        isFeatured: p.isFeatured ?? false,
        seoTitle: `${p.name} | ورنا`,
        seoDescription: p.shortDescription,
        variants: {
          create: p.variants.map((v) => ({
            color: v.color,
            sku: v.sku,
            stock: v.stock,
            priceOverride: v.priceOverride,
          })),
        },
        // No images: ProductImage rows omitted; ProductImage component
        // renders the placeholder until photos are provided.
      },
    });
  }

  // Admin user — credentials come ONLY from env (no hardcoded defaults).
  // If ADMIN_PHONE / ADMIN_INITIAL_PASSWORD are not set, the admin is skipped.
  const { validateSeedEnv } = await import("../src/lib/env");
  const admin = validateSeedEnv();
  if (admin) {
    const bcrypt = await import("bcryptjs");
    const passwordHash = await bcrypt.hash(admin.password, 10);
    await prisma.user.upsert({
      where: { phone: admin.phone },
      update: {},
      create: {
        name: "مدیر ورنا",
        phone: admin.phone,
        role: "ADMIN",
        passwordHash,
        mustChangePassword: true, // force password change on first login
      },
    });
    console.log(`Admin user seeded for ${admin.phone} (must change password on first login).`);
  } else {
    console.log(
      "⚠ ADMIN_PHONE / ADMIN_INITIAL_PASSWORD تنظیم نشده‌اند — کاربر مدیر ساخته نشد. " +
        "برای ساخت مدیر، این دو متغیر را در .env قرار دهید و seed را دوباره اجرا کنید."
    );
  }

  // Sample discount code.
  await prisma.discountCode.upsert({
    where: { code: "WELCOME" },
    update: {},
    create: { code: "WELCOME", type: "PERCENT", value: 10, minOrder: 2000000 },
  });

  console.log(
    `Seeded ${products.length} products, ${categories.length * 5 + 4} categories (approx), admin user, discount code.`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
