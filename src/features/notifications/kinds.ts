import { isManager, type Me, mayManageStore, mayOpen } from '@/features/auth';

type Role = Me['stores'][number]['role'];

/** The names are the server's. It sends only what the person's role allows. */
const kinds = [
  {
    id: 'orders',
    label: 'New orders',
    details: 'As soon as one comes in',
    isFor: (role: Role) => mayOpen(role, 'orders'),
  },
  {
    id: 'attention',
    label: 'Orders that need you',
    details: 'When automatic booking leaves one for a person',
    isFor: (role: Role) => mayOpen(role, 'orders'),
  },
  {
    id: 'approvals',
    label: 'Requests for approval',
    details: 'When a store manager asks for a change',
    isFor: mayManageStore,
  },
  {
    id: 'answers',
    label: 'Answers to your requests',
    details: 'When a change you asked for is decided',
    isFor: (role: Role) => isManager(role) && !mayManageStore(role),
  },
] as const;

export type Kind = (typeof kinds)[number]['id'];

/** What someone can be told about in at least one of their stores. */
export const kindsFor = ({ stores }: Pick<Me, 'stores'>) =>
  kinds.filter(({ isFor }) => stores.some(({ role }) => isFor(role)));
