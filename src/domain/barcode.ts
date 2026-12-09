/** バーコード文字列の正規化（空白・全角を除去） */
export function normalizeBarcode(raw: string): string {
  return raw
    .trim()
    .replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/\s+/g, '');
}

/** EAN/JAN/UPC（8/12/13/14桁）のチェックディジット検証 */
export function isValidGtin(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop()!;
  const sum = digits
    .reverse()
    .reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** 数字のみのコードか（外部検索に回すのはGTINに限定する） */
export function isNumericCode(code: string): boolean {
  return /^\d+$/.test(code);
}
