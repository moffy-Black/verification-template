const armDistance = 8;

export const swipeDeleteDistance = 80;

export function swipeOffset(originX: number, clientX: number): number {
  const dx = clientX - originX;
  if (dx > -armDistance) return 0;
  return dx;
}

export function swipeReachesDelete(originX: number, clientX: number): boolean {
  return originX - clientX >= swipeDeleteDistance;
}
