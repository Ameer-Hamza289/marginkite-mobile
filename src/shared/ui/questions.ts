export type Question = {
  title: string;
  text: string;
  yes: string;
  /** The way out; "Cancel" unless that could be taken for the change itself. */
  no?: string;
  /** Saying yes takes something away. */
  destructive?: boolean;
};

export type AskedQuestion = Question & { askedAt: number; answer: (yes: boolean) => void };

let current: AskedQuestion | null = null;
const listeners = new Set<() => void>();

function show(next: AskedQuestion | null) {
  current = next;
  listeners.forEach((listener) => listener());
}

/** Asks before a change. Only a press on the yes button counts as yes. */
function ask(question: Question): Promise<boolean> {
  // Nobody can answer a question that another one has replaced.
  current?.answer(false);
  return new Promise((resolve) => {
    const answer = (yes: boolean) => {
      if (current === asked) show(null);
      resolve(yes);
    };
    const asked = { ...question, askedAt: Date.now(), answer };
    show(asked);
  });
}

export const questions = {
  ask,
  current: () => current,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};
