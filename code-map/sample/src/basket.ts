import { total } from "./index";

export interface Basket {
	count(item: string): number;
}

export class ShopBasket implements Basket {
	count(item: string): number {
		return total([item.length]);
	}
}

/** Another function of the same name, which nobody outside this file can call. */
export const other = () => {
	const total = () => 1;
	return total();
};
