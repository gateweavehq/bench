export function total(prices: number[]): number {
	return prices.reduce((sum, price) => sum + price, 0);
}

export const passed = (list: number[][]) => list.map(total);
