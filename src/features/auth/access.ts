import type { Me } from './schemas';
import { useMe } from './useMe';

type Role = NonNullable<Me['store']>['role'];
/** `figures` are what the store earns and spends, `stock` its products and packaging. */
export type Area = 'figures' | 'orders' | 'stock';

/** Roles that may open only a part. Every other role may open everything. */
const limited: Partial<Record<Role, Area[]>> = { support: ['orders'], inventory: ['stock'] };

/** Whether to offer something to a person. The server decides by itself, and refuses what is not theirs. */
export const mayOpen = (role: Role, area: Area): boolean => limited[role]?.includes(area) ?? true;

/** The same for whoever is logged in. Until the store is read, everything is offered. */
export function useMayOpen(area: Area): boolean {
  const role = useMe().data?.store?.role;
  return !role || mayOpen(role, area);
}
