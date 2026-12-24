import { Line, Section } from '../Section';

/** What the server found wrong with the booking it prepared. */
export function Issues({ issues }: { issues: string[] }) {
  if (!issues.length) return null;
  return (
    <Section title="Check before booking" tone="danger">
      {issues.map((issue) => (
        <Line key={issue}>{issue}</Line>
      ))}
    </Section>
  );
}
