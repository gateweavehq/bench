import type { Basket } from "./basket";

export const look = (basket: Basket) => basket.count("apple");

export const fake: Basket = { count: () => 0 };

export async function later() {
	const { total: sumUp } = await import("./price");
	return sumUp([1, 2]);
}
