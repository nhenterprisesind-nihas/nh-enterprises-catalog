export function encodeOrderNumberPathSegment(orderNo: string): string {
  return encodeURIComponent(orderNo);
}
