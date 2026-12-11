import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, Linking, View } from 'react-native';

import { Avatar, Button, Screen, Text } from '@/components/ui';
import { useSession } from '@/features/auth/hooks';
import { useMyProfile } from '@/features/profile/hooks';
import { colors } from '@/theme/tokens';

import { CameraDeniedError, mapPhotoError, type PhotoErrorInfo } from '../errors';
import { useAvatarUrls, useRemoveAvatar, useSetAvatar } from '../hooks';
import { logPhotoFailure } from '../log';

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 1,
};

type Failure = { info: PhotoErrorInfo; again: () => void };

/** The worker's profile photo: add, replace or remove. */
export function PhotoScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { session } = useSession();
  const userId = session?.user.id ?? '';
  const name = useMyProfile().data?.first_name ?? '';
  const uri = useAvatarUrls([userId])[userId];
  const setPhoto = useSetAvatar();
  const removePhoto = useRemoveAvatar();

  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  // Synchronous lock, so a double tap cannot open two pickers or upload twice.
  const lock = useRef(false);
  // Do not navigate if the user has already left the screen during an upload.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /** Runs one action at a time. `action` resolves to true when the photo has changed. */
  const run = async (action: () => Promise<boolean>, again: () => void) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setFailure(null);
    try {
      if ((await action()) && mounted.current) router.back();
    } catch (error) {
      logPhotoFailure('pick', error);
      setFailure({ info: mapPhotoError(error), again });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const upload = (picked: string) =>
    void run(
      async () => {
        await setPhoto.mutateAsync(picked);
        return true;
      },
      () => upload(picked),
    );

  const choose = (source: 'gallery' | 'camera') =>
    void (async () => {
      let picked: string | undefined;
      await run(
        async () => {
          if (source === 'camera') {
            const permission = await ImagePicker.requestCameraPermissionsAsync();
            if (!permission.granted) throw new CameraDeniedError();
          }
          const result =
            source === 'camera'
              ? await ImagePicker.launchCameraAsync(PICKER_OPTIONS)
              : await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
          // A cancelled picker is not an error: stay on the screen.
          picked = result.canceled ? undefined : result.assets[0]?.uri;
          return false;
        },
        () => choose(source),
      );
      if (picked) upload(picked);
    })();

  const remove = () =>
    void run(
      async () => {
        await removePhoto.mutateAsync();
        return true;
      },
      remove,
    );

  const confirmRemove = () =>
    Alert.alert(t('photo.confirmRemove'), undefined, [
      { text: t('photo.cancel'), style: 'cancel' },
      { text: t('photo.remove'), style: 'destructive', onPress: remove },
    ]);

  const working = setPhoto.isPending || removePhoto.isPending;

  return (
    <Screen>
      <Button
        testID="photo-back"
        variant="ghost"
        title={t('common.back')}
        onPress={() => router.back()}
        className="self-start"
      />
      <Text variant="title" className="mt-2" testID="photo-title">
        {t('photo.title')}
      </Text>

      <View className="mt-6 items-center">
        <View>
          <Avatar testID="photo-avatar" uri={uri} name={name} size="lg" />
          {working ? (
            <View
              testID="photo-progress"
              className="absolute inset-0 items-center justify-center rounded-full bg-background opacity-80"
            >
              <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
            </View>
          ) : null}
        </View>
        {setPhoto.isPending ? (
          <Text variant="caption" className="mt-2">
            {t('photo.uploading')}
          </Text>
        ) : null}
      </View>

      <Text variant="caption" className="mb-4 mt-6">
        {t('photo.note')}
      </Text>

      {failure ? (
        <View className="mb-4" testID="photo-error">
          <Text variant="error">{t(failure.info.key)}</Text>
          {failure.info.openSettings ? (
            <Button
              testID="photo-open-settings"
              variant="secondary"
              title={t('photo.openSettings')}
              onPress={() => void Linking.openSettings()}
              className="mt-2 self-start"
            />
          ) : null}
          {failure.info.retry ? (
            <Button
              testID="photo-retry"
              variant="ghost"
              title={t('common.retry')}
              disabled={busy}
              onPress={failure.again}
              className="self-start"
            />
          ) : null}
        </View>
      ) : null}

      <Button testID="photo-gallery" title={t('photo.fromGallery')} disabled={busy} onPress={() => choose('gallery')} />
      <Button
        testID="photo-camera"
        variant="secondary"
        title={t('photo.takePhoto')}
        disabled={busy}
        onPress={() => choose('camera')}
        className="mt-2"
      />
      {uri ? (
        <Button
          testID="photo-remove"
          variant="ghost"
          title={t('photo.remove')}
          disabled={busy}
          onPress={confirmRemove}
          className="mt-2"
        />
      ) : null}
    </Screen>
  );
}
