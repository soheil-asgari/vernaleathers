import { toFa } from "./toFa";

/** Format a Toman amount as "۱٬۲۵۰٬۰۰۰ تومان". Amounts are integers in Toman. */
export function formatPrice(toman: number): string {
  const grouped = toman.toLocaleString("en-US").replace(/,/g, "٬");
  return `${toFa(grouped)} تومان`;
}
