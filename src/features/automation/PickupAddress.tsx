import { useToken } from '@/features/auth';
import { useReloadable } from '@/shared/api';
import { ChoiceList, QueryCard } from '@/shared/ui';

import { readAddresses } from './api';
import type { Form } from './useSettingsForm';

const byItself = { id: '', name: 'Your usual address at PostEx' };

/** Where PostEx picks parcels up. */
export function PickupAddress({ form, storeId }: { form: Form; storeId: string }) {
  const token = useToken();
  const addresses = useReloadable(['pickup-addresses', storeId], () => readAddresses(token));
  return (
    <QueryCard
      title="PostEx picks up at"
      icon="location-outline"
      query={addresses}
      loadingHeight={120}
    >
      {(all) => (
        <ChoiceList
          choices={[
            byItself,
            ...all.map(({ code, type, city }) => ({
              id: code,
              name: [code, type, city].filter(Boolean).join(' · '),
            })),
          ]}
          chosen={form.fields.pickupAddressCode}
          onChoose={(pickupAddressCode) => form.onChange({ pickupAddressCode })}
        />
      )}
    </QueryCard>
  );
}
