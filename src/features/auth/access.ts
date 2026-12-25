import type { Me } from './schemas';
import { useMe } from './useMe';

type Role = NonNullable<Me['store']>['role'];
/** `figures` are what the store earns and spends, `stock` how much is left of its products and packaging. */
export type Area = 'figures' | 'orders' | 'stock' | 'stockChanges';

/** Roles that may open only a part. Every other role may open everything. */
const limited: Partial<Record<Role, Area[]>> = { support: ['orders'], inventory: ['stock'] };

/** Whether to offer something to a person. The server decides by itself, and refuses what is not theirs. */
export const mayOpen = (role: Role, area: Area): boolean => limited[role]?.includes(area) ?? true;

/** Those who run the store: they see what money reached the bank, and may change how it works. */
export const isManager = (role: Role): boolean => ['owner', 'admin', 'manager'].includes(role);

/** Those who may change the store itself, its team and its connections. */
export const mayManageStore = (role: Role): boolean => ['owner', 'admin'].includes(role);

/** `mayOpen` for whoever is logged in. Until the store is read, everything is offered. */
export function useMayOpen(...areas: Area[]): boolean {
  const role = useMe().data?.store?.role;
  return !role || areas.some((area) => mayOpen(role, area));
}

export const roleNames: Record<Role, string> = {
  owner: 'Owner',
  admin: 'Admin',
  manager: 'Store manager',
  staff: 'Staff',
  support: 'Customer support',
  inventory: 'Inventory manager',
};
