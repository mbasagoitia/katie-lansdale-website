export function validMusicPrice(price: number): boolean {
  return Number.isFinite(price) && price >= 0.5 && Math.abs(price * 100 - Math.round(price * 100)) < 1e-8
}

export const musicPriceMessage = "Enter a price of at least $0.50, using no more than two decimal places."
