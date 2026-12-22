import { useState } from 'react';

import { money } from '@/shared/format';
import { Button, ErrorText, FigureRow } from '@/shared/ui';

import { useSubmit } from '../actions/useSubmit';
import type { OrderContext } from '../OrderView';
import { Line, Section } from '../Section';
import { bookParcel } from './changes';
import { CityPicker } from './CityPicker';
import { type Fields, fieldsOf, type Problems, readFields, summaryOf } from './fields';
import { ParcelFields } from './ParcelFields';
import type { BookingDraft, Courier } from './schemas';

type Props = {
  context: OrderContext;
  courier: Courier;
  draft: BookingDraft & { payload: NonNullable<BookingDraft['payload']> };
  /** What was corrected so far. Kept outside, so it survives a change of courier. */
  corrections: Corrections;
  onCorrect: (corrections: Corrections) => void;
};

/** Everything but the city: each courier has its own list of those. */
export type Corrections = Partial<Omit<Fields, 'cityName'>>;

function Issues({ issues }: { issues: string[] }) {
  if (!issues.length) return null;
  return (
    <Section title="Check before booking">
      {issues.map((issue) => (
        <Line key={issue} tone="warning">
          {issue}
        </Line>
      ))}
    </Section>
  );
}

/** The booking the server prepared, open for correction, up to the question before it is sent. */
export function BookingForm({ context, courier, draft, corrections, onCorrect }: Props) {
  const { order, currency } = context;
  const [prepared] = useState(() => fieldsOf(draft.payload));
  const [cityName, setCityName] = useState(prepared.cityName);
  const fields: Fields = { ...prepared, ...corrections, cityName };
  const [problems, setProblems] = useState<Problems>({});
  const [attempts, setAttempts] = useState(0);
  const { submit, busy, disabled } = useSubmit(context);

  const book = () => {
    setAttempts(attempts + 1);
    const read = readFields(fields, courier.name);
    setProblems('problems' in read ? read.problems : {});
    if (!('parcel' in read)) return;
    void submit(bookParcel(order, { courier, parcel: read.parcel, city: draft.city }, currency));
  };

  return (
    <>
      <Issues issues={draft.issues ?? []} />
      <CityPicker
        courier={courier}
        chosen={fields.cityName}
        suggested={draft.city?.candidates ?? []}
        problem={problems.cityName}
        onChoose={setCityName}
      />
      <ParcelFields
        fields={fields}
        problems={problems}
        onChange={(name, value) => onCorrect({ ...corrections, [name]: value })}
      />
      <FigureRow
        label="Collect on delivery"
        value={money(Math.max(0, order.order.outstanding), currency)}
      />
      {/* The field itself may be off screen. A new key has each attempt read out. */}
      <ErrorText key={attempts} message={summaryOf(problems)} />
      <Button
        label={`Book with ${courier.name}`}
        loading={busy}
        disabled={disabled}
        onPress={book}
      />
    </>
  );
}
