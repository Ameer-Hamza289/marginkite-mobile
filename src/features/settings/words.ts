import type { Role } from './api';

export const roleNames: Record<Role, string> = {
  owner: 'Owner',
  admin: 'Admin',
  manager: 'Store manager',
  staff: 'Staff',
  support: 'Customer support',
  inventory: 'Inventory manager',
};

/** What someone may do, for whoever hands the role out. */
export const roleMeans: Record<Role, string> = {
  owner: 'Everything. This cannot be changed.',
  admin: 'Everything, including connections and the team. Can also change or remove other admins.',
  manager:
    'Everything except connections, the team and the store itself. Changes to automation switches and contacts wait for your approval.',
  staff: 'Orders, booking, products, costs, figures and automation. Automation needs no approval.',
  support: 'Orders and courier follow-ups. Sees no profit or costs.',
  inventory: 'Sees stock and supplies, without costs. Changes nothing.',
};

const given: Role[] = ['staff', 'manager', 'support', 'inventory', 'admin'];

/** The roles that can be handed out. A store has one owner. */
export const roleChoices = given.map((id) => ({ id, name: roleNames[id] }));
