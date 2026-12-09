import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Controller, FormProvider, useForm, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { Button, Chip, DateField, Screen, SelectableCard, Stepper, Text, TextField, TimeField } from '@/components/ui';
import { usePositions } from '@/features/catalog/hooks';
import { usePositionLabel } from '@/features/catalog/usePositionLabel';
import { useMyCompany } from '@/features/employer/hooks';
import { colors } from '@/theme/tokens';

import { HEADCOUNT_MAX, HEADCOUNT_MIN, MAX_DAYS_AHEAD, cooperationTypes, experienceOptions } from '../constants';
import { mapRequestError, type RequestErrorKey } from '../errors';
import { formatTime } from '../format';
import { useCreateRequest } from '../hooks';
import { computeSchedule } from '../mappers';
import { defaultRequestFormValues, requestFormSchema, type RequestFormValues } from '../schemas';
import { errorKey } from '@/features/worker/components/fieldError';

const DATE_TIME_FIELDS = ['startDate', 'startTime', 'endDate', 'endTime'] as const;

export function RequestForm({ initial }: { initial?: Partial<RequestFormValues> }) {
  const defaultValues = useMemo(() => ({ ...defaultRequestFormValues, ...initial }), [initial]);
  const form = useForm<RequestFormValues>({
    resolver: zodResolver(requestFormSchema),
    defaultValues,
    mode: 'onChange',
  });

  return (
    <FormProvider {...form}>
      <RequestFormBody />
    </FormProvider>
  );
}

function RequestFormBody() {
  const { t } = useTranslation();
  const router = useRouter();
  const { handleSubmit, setError } = useFormContext<RequestFormValues>();
  const create = useCreateRequest();
  const [bannerKey, setBannerKey] = useState<RequestErrorKey | null>(null);
  const [pending, setPending] = useState(false);
  // Synchronous lock: two taps in the same frame cannot both pass before `pending` renders.
  const submitting = useRef(false);

  const submit = handleSubmit(async (values) => {
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setBannerKey(null);
    try {
      const id = await create.mutateAsync(values);
      // Replace the form with the new request's details (no way back into a filled form).
      router.replace({ pathname: '/requests/[id]', params: { id } });
    } catch (error) {
      const info = mapRequestError(error);
      if (info.field) setError(info.field, { type: 'server', message: info.key });
      else setBannerKey(info.key);
      submitting.current = false;
      setPending(false);
    }
  });

  return (
    <Screen scroll={false}>
      <Text variant="title" className="mb-4">
        {t('requests.form.title')}
      </Text>
      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <VenueLine />
        <PositionField />
        <CooperationField />
        <WhenFields />
        <RateField />
        <HeadcountField />
        <ExperienceField />
        {bannerKey ? (
          <Text variant="error" className="mb-4" testID="request-error">
            {t(bannerKey)}
          </Text>
        ) : null}
      </ScrollView>
      <Button
        testID="request-submit"
        title={t('requests.form.submit')}
        loading={pending}
        onPress={() => void submit()}
        className="mt-4"
      />
      <Button
        testID="request-cancel-form"
        variant="ghost"
        title={t('common.back')}
        disabled={pending}
        onPress={() => router.back()}
      />
    </Screen>
  );
}

function SectionLabel({ children }: { children: string }) {
  return <Text className="mb-2 text-sm font-medium text-text">{children}</Text>;
}

function VenueLine() {
  const { t } = useTranslation();
  const company = useMyCompany();
  const venue = company.data?.locations[0];
  return (
    <View className="mb-6" testID="request-venue">
      <SectionLabel>{t('requests.form.venue')}</SectionLabel>
      {venue ? (
        <Text>
          {venue.name}, {venue.address}
        </Text>
      ) : company.isPending ? (
        <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
      ) : (
        <Text variant="error">{t('common.errors.unknown')}</Text>
      )}
    </View>
  );
}

function PositionField() {
  const { t } = useTranslation();
  const { watch, setValue, formState } = useFormContext<RequestFormValues>();
  const positions = usePositions();
  const positionLabel = usePositionLabel();
  const selected = watch('positionId');
  const error = errorKey(formState.errors.positionId);

  return (
    <View className="mb-6">
      <SectionLabel>{t('requests.form.position')}</SectionLabel>
      {positions.isPending ? (
        <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
      ) : positions.isError ? (
        <Button variant="ghost" title={t('common.retry')} onPress={() => void positions.refetch()} className="self-start" />
      ) : (
        <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
          {positions.data.map((p) => (
            <Chip
              key={p.id}
              testID={`request-position-${p.slug}`}
              role="radio"
              label={positionLabel(p.id)}
              selected={selected === p.id}
              onPress={() => setValue('positionId', p.id, { shouldDirty: true, shouldValidate: true })}
            />
          ))}
        </View>
      )}
      {error ? <Text variant="error" className="mt-2">{t(error)}</Text> : null}
    </View>
  );
}

function CooperationField() {
  const { t } = useTranslation();
  const { watch, setValue, formState } = useFormContext<RequestFormValues>();
  const selected = watch('cooperation');
  const error = errorKey(formState.errors.cooperation);

  return (
    <View className="mb-6">
      <SectionLabel>{t('requests.form.cooperation')}</SectionLabel>
      <View accessibilityRole="radiogroup">
        {cooperationTypes.map((value) => (
          <SelectableCard
            key={value}
            testID={`request-coop-${value}`}
            title={t(`requests.cooperation.${value}`)}
            selected={selected === value}
            onSelect={() => setValue('cooperation', value, { shouldDirty: true, shouldValidate: true })}
            className="mb-3"
          />
        ))}
      </View>
      {error ? <Text variant="error">{t(error)}</Text> : null}
    </View>
  );
}

/** Inputs depend on the cooperation type (spec 05, section 3.3). */
function WhenFields() {
  const { t, i18n } = useTranslation();
  const { watch, setValue, trigger, formState } = useFormContext<RequestFormValues>();
  const values = watch();
  const { cooperation } = values;
  if (!cooperation) return null;

  const today = new Date();
  const min = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const max = new Date(min.getFullYear(), min.getMonth(), min.getDate() + MAX_DAYS_AHEAD);
  const { endsNextDay } = computeSchedule(values);
  const formatDate = (d: Date) => d.toLocaleDateString(i18n.language, { dateStyle: 'long' });
  const showTime = (d: Date) => formatTime(d, i18n.language);

  const set = (name: (typeof DATE_TIME_FIELDS)[number], value: Date) => {
    setValue(name, value, { shouldDirty: true, shouldValidate: true });
    // The start, the end and their order depend on each other.
    if (formState.isSubmitted) void trigger([...DATE_TIME_FIELDS]);
  };
  const err = (name: (typeof DATE_TIME_FIELDS)[number]) => {
    const key = errorKey(formState.errors[name]);
    return key ? t(key) : undefined;
  };

  return (
    <View className="mb-2">
      <DateField
        testID="request-date"
        label={t(cooperation === 'casual' ? 'requests.form.startDate' : 'requests.form.date')}
        placeholder={t('requests.form.pickDate')}
        value={values.startDate}
        minimumDate={min}
        maximumDate={max}
        formatDate={formatDate}
        onChange={(d) => set('startDate', d)}
        error={err('startDate')}
      />
      <TimeField
        testID="request-start-time"
        label={t('requests.form.startTime')}
        placeholder={t('requests.form.pickTime')}
        value={values.startTime}
        formatTime={showTime}
        onChange={(d) => set('startTime', d)}
        error={err('startTime')}
      />
      {cooperation === 'casual' ? (
        <DateField
          testID="request-end-date"
          label={t('requests.form.endDate')}
          placeholder={t('requests.form.pickDate')}
          value={values.endDate}
          minimumDate={values.startDate ?? min}
          maximumDate={new Date(max.getFullYear(), max.getMonth(), max.getDate() + 365)}
          formatDate={formatDate}
          onChange={(d) => set('endDate', d)}
          error={err('endDate')}
        />
      ) : null}
      {cooperation !== 'permanent' ? (
        <>
          <TimeField
            testID="request-end-time"
            label={t('requests.form.endTime')}
            placeholder={t('requests.form.pickTime')}
            value={values.endTime}
            formatTime={showTime}
            onChange={(d) => set('endTime', d)}
            error={err('endTime')}
          />
          {endsNextDay ? (
            <Text variant="caption" className="-mt-2 mb-4" testID="request-next-day-hint">
              {t('requests.form.endsNextDay')}
            </Text>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

function RateField() {
  const { t } = useTranslation();
  const { control, formState } = useFormContext<RequestFormValues>();
  const error = errorKey(formState.errors.rate);

  return (
    <Controller
      control={control}
      name="rate"
      render={({ field }) => (
        <TextField
          testID="request-rate"
          label={t('requests.form.rate')}
          helper={t('requests.form.rateHelp')}
          value={field.value}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          keyboardType="decimal-pad"
          error={error ? t(error) : undefined}
        />
      )}
    />
  );
}

function HeadcountField() {
  const { t } = useTranslation();
  const { watch, setValue, formState } = useFormContext<RequestFormValues>();
  const error = errorKey(formState.errors.headcount);

  return (
    <Stepper
      testID="request-headcount"
      label={t('requests.form.headcount')}
      value={watch('headcount')}
      min={HEADCOUNT_MIN}
      max={HEADCOUNT_MAX}
      decrementLabel={t('requests.form.headcountLess')}
      incrementLabel={t('requests.form.headcountMore')}
      onChange={(n) => setValue('headcount', n, { shouldDirty: true, shouldValidate: true })}
      error={error ? t(error) : undefined}
    />
  );
}

function ExperienceField() {
  const { t } = useTranslation();
  const { watch, setValue } = useFormContext<RequestFormValues>();
  const selected = watch('experienceMonths');

  return (
    <View className="mb-6">
      <SectionLabel>{t('requests.form.experience')}</SectionLabel>
      <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
        {experienceOptions.map((option) => (
          <Chip
            key={option.key}
            testID={`request-exp-${option.months}`}
            role="radio"
            label={t(`requests.experience.${option.key}`)}
            selected={selected === option.months}
            onPress={() => setValue('experienceMonths', option.months, { shouldDirty: true })}
          />
        ))}
      </View>
    </View>
  );
}
