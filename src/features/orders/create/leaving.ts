/** What is asked before an order that is being taken is left. */
export const leaving = {
  discard: {
    title: 'Discard this order?',
    text: 'It has not been created yet.',
    yes: 'Discard',
    no: 'Keep it',
    destructive: true,
  },
  leaveIt: {
    title: 'Leave while it is being created?',
    text: 'It goes on without this page. The Orders page then has the order, or says why it has not.',
    yes: 'Leave',
    no: 'Stay',
  },
};
