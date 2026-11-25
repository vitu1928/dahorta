import { Injectable, effect } from '@angular/core';
import { signal, computed } from '@angular/core';
import { CartItem, Product, SelecaoCombo } from './customer.models';

@Injectable({ providedIn: 'root' })
export class CartStateService {
  items = signal<CartItem[]>(this.loadCartFromStorage());
  orderNotes = signal<string>('');

  constructor() {
    // Save items to localStorage whenever the signal changes
    effect(() => {
      try {
        localStorage.setItem('dahorta_cart', JSON.stringify(this.items()));
      } catch (e) {
        console.error('Error saving cart to storage:', e);
      }
    });
  }

  private loadCartFromStorage(): CartItem[] {
    try {
      const stored = localStorage.getItem('dahorta_cart');
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      console.error('Error loading cart from storage:', e);
      return [];
    }
  }

  count = computed(() =>
    this.items().reduce((acc, item) => acc + item.quantity, 0)
  );

  total = computed(() =>
    this.items().reduce((acc, item) => acc + item.price * item.quantity, 0)
  );

  addItem(product: Product, quantity: number = 1, subItems?: SelecaoCombo[]) {
    const key = this.getLineKey({ productId: product.id, subItems });
    const existing = this.items().find(item => this.getLineKey(item) === key);

    if (existing) {
      this.items.update(items => items.map(item =>
        this.getLineKey(item) === key ? { ...item, quantity: item.quantity + quantity } : item
      ));
    } else {
      const newItem: CartItem = {
        productId: product.id,
        name: product.name,
        quantity,
        price: product.price,
        image: product.image,
        subItems: subItems?.map(selection => ({ ...selection })),
      };
      this.items.set([...this.items(), newItem]);
    }
  }

  getLineKey(item: Pick<CartItem, 'productId' | 'subItems'>): string {
    const selections = [...(item.subItems ?? [])]
      .map(selection => [selection.slotId, selection.productId])
      .sort(([slotA], [slotB]) => slotA.localeCompare(slotB));
    return JSON.stringify([item.productId, selections]);
  }

  removeItem(lineKey: string) {
    this.items.update(items => items.filter(item => this.getLineKey(item) !== lineKey));
  }

  updateQuantity(lineKey: string, quantity: number) {
    this.items.update(items => items.map(item =>
      this.getLineKey(item) === lineKey ? { ...item, quantity: Math.max(1, quantity) } : item
    ));
  }

  clear() {
    this.items.set([]);
  }
}
