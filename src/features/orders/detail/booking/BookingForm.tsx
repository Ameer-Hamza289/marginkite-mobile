import { useState } from 'react';

import { money } from '@/shared/format';
import { Button, FigureRow } from '@/shared/ui';

import { useSubmit } from '../actions/useSubmit';
import type { OrderContext } from '../OrderView';
import { Line, Section } from '../Section';
import { bookParcel } from './changes';
import { CityPicker } from './CityPicker';
import { type Fields, fieldsOf, type Problems, readFields } from './fields';
import { ParcelFields } from './ParcelFields';
import type { BookingDraft, Courier } from './schemas';

const sureOfCity = new Set(['exact', 'learned', 'high']);

type Props = {
  context: OrderContext;
  courier: Courier;
  draft: BookingDraft & { payload: NonNullable<BookingDraft['payload']> };
};

/** The booking the server prepared, open for correction, up to the question before it is sent. */
export function BookingForm({ context, courier, draft }: Props) {
  const { order, currency } = context;
  const [fields, setFields] = useState<Fields>(() => fieldsOf(draft.payload));
  const [problems, setProblems] = useState<Problems>({});
  const { submit, busy, disabled } = useSubmit(context);
  const change = (name: keyof Fields, value: string) => setFields({ ...fields, [name]: value });

  const book = () => {
    const read = readFields(fields, courier.name);
    setProblems('problems' in read ? read.problems : {});
    if (!('parcel' in read)) return;
    const cityGuessed = !sureOfCity.has(draft.city?.confidence ?? 'none');
    void submit(bookParcel(order, { courier, parcel: read.parcel, cityGuessed }, currency));
  };

  return (
    <>
      {draft.issues?.length ? (
        <Section title="Check before booking">
          {draft.issues.map((issue) => (
            <Line key={issue} tone="warning">
              {issue}
            </Line>
          ))}
        </Section>
      ) : null}
      <CityPicker
        courier={courier}
        chosen={fields.cityName}
        suggested={draft.city?.candidates ?? []}
        problem={problems.cityName}
        onChoose={(city) => change('cityName', city)}
      />
      <ParcelFields fields={fields} problems={problems} onChange={change} />
      <FigureRow
        label="Collect on delivery"
        value={money(Math.max(0, order.order.outstanding), currency)}
      />
      <Button
        label={`Book with ${courier.name}`}
        loading={busy}
        disabled={disabled}
        onPress={book}
      />
    </>
  );
}
