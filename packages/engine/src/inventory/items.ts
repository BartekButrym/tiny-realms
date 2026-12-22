/** Items of the MVP (GDD 10) and of the later quests. Coins are a separate counter, not an item. */
export type ItemId = 'ranger_amulet' | 'health_potion' | 'herbs' | 'timber' | 'medallion';

export type ItemDefinition = {
  readonly id: ItemId;
  /** Most of this item a player can carry; 1 means a unique item. */
  readonly maxQuantity: number;
  /** Quest items cannot be used or removed by the player. */
  readonly questItem: boolean;
};

export const ITEMS: Readonly<Record<ItemId, ItemDefinition>> = {
  ranger_amulet: { id: 'ranger_amulet', maxQuantity: 1, questItem: true },
  health_potion: { id: 'health_potion', maxQuantity: 5, questItem: false },
  herbs: { id: 'herbs', maxQuantity: 20, questItem: false },
  timber: { id: 'timber', maxQuantity: 3, questItem: true },
  medallion: { id: 'medallion', maxQuantity: 1, questItem: true },
};
