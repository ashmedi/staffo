import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking } from 'react-native';

import { supabase } from '@/lib/supabase';

import { PhotoScreen } from '../components/PhotoScreen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }) }));
jest.mock('@/features/auth/hooks', () => ({
  useSession: () => ({ session: { user: { id: 'me' } } }),
  useSignOut: () => ({ mutate: jest.fn() }),
}));
jest.mock('@/features/profile/hooks', () => ({ useMyProfile: () => ({ data: { first_name: 'Michał' } }) }));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('../processing', () => ({
  prepareAvatar: jest.fn(async () => ({ uri: 'file:///out.jpg', data: new ArrayBuffer(8), size: 8 })),
  PhotoTooLargeError: class extends Error {},
}));

const gallery = ImagePicker.launchImageLibraryAsync as jest.Mock;
const camera = ImagePicker.launchCameraAsync as jest.Mock;
const permission = ImagePicker.requestCameraPermissionsAsync as jest.Mock;
const rpc = jest.fn();
const upload = jest.fn();
const remove = jest.fn();
const createSignedUrls = jest.fn();
Object.assign(supabase, { rpc, storage: { from: () => ({ createSignedUrls, upload, remove }) } });

let currentPath: string | null;
let setAvatarError: { message: string } | null;
const picked = { canceled: false, assets: [{ uri: 'file:///in.jpg' }] };

const renderScreen = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } })}
    >
      <PhotoScreen />
    </QueryClientProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  currentPath = null;
  setAvatarError = null;
  rpc.mockImplementation(async (name: string) => {
    if (name === 'get_worker_avatars') return { data: currentPath ? { me: currentPath } : {}, error: null };
    if (name === 'set_avatar') return setAvatarError ? { data: null, error: setAvatarError } : { data: 'me/old.jpg', error: null };
    return { data: 'me/old.jpg', error: null };
  });
  createSignedUrls.mockResolvedValue({
    data: [{ path: 'me/old.jpg', signedUrl: 'https://signed/me', error: null }],
    error: null,
  });
  upload.mockResolvedValue({ error: null });
  remove.mockResolvedValue({ error: null });
  gallery.mockResolvedValue(picked);
  camera.mockResolvedValue(picked);
  permission.mockResolvedValue({ granted: true });
});

describe('PhotoScreen', () => {
  it('shows the note and both sources, and no "Remove" without a photo', async () => {
    await renderScreen();
    expect(screen.getByText('Twoje zdjęcie będą widzieć pracodawcy.')).toBeOnTheScreen();
    expect(screen.getByTestId('photo-gallery')).toBeOnTheScreen();
    expect(screen.getByTestId('photo-camera')).toBeOnTheScreen();
    expect(screen.queryByTestId('photo-remove')).toBeNull();
  });

  it('gallery: crops to a square, uploads, sets the photo, deletes the old file and goes back', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByTestId('photo-gallery'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(gallery).toHaveBeenCalledWith(expect.objectContaining({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1] }));
    const path = upload.mock.calls[0][0];
    expect(rpc).toHaveBeenCalledWith('set_avatar', { p_path: path });
    expect(remove).toHaveBeenCalledWith(['me/old.jpg']);
    expect(permission).not.toHaveBeenCalled();
  });

  it('camera: asks for permission and uploads', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByTestId('photo-camera'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(permission).toHaveBeenCalled();
    expect(camera).toHaveBeenCalled();
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('deletes the new file when saving fails after the upload, and offers a retry', async () => {
    setAvatarError = { message: 'file_not_found' };
    await renderScreen();
    await fireEvent.press(screen.getByTestId('photo-gallery'));
    await waitFor(() => expect(screen.getByTestId('photo-error')).toHaveTextContent(/Nie udało się wysłać zdjęcia/));
    expect(remove).toHaveBeenCalledWith([upload.mock.calls[0][0]]);
    expect(mockBack).not.toHaveBeenCalled();

    setAvatarError = null;
    await fireEvent.press(screen.getByTestId('photo-retry'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    // The same picture is sent again, without opening the picker.
    expect(gallery).toHaveBeenCalledTimes(1);
    expect(upload).toHaveBeenCalledTimes(2);
  });

  it('shows the network message when the upload fails', async () => {
    upload.mockResolvedValue({ error: { name: 'StorageUnknownError', message: 'Network request failed' } });
    await renderScreen();
    await fireEvent.press(screen.getByTestId('photo-gallery'));
    await waitFor(() => expect(screen.getByTestId('photo-error')).toHaveTextContent(/Brak połączenia/));
    expect(rpc).not.toHaveBeenCalledWith('set_avatar', expect.anything());
  });

  it('does nothing when the picker is cancelled', async () => {
    gallery.mockResolvedValue({ canceled: true, assets: null });
    await renderScreen();
    await fireEvent.press(screen.getByTestId('photo-gallery'));
    await waitFor(() => expect(screen.getByTestId('photo-gallery').props.accessibilityState.disabled).toBe(false));
    expect(upload).not.toHaveBeenCalled();
    expect(screen.queryByTestId('photo-error')).toBeNull();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('camera denied: message with a button to the phone settings', async () => {
    permission.mockResolvedValue({ granted: false });
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    await renderScreen();
    await fireEvent.press(screen.getByTestId('photo-camera'));
    await waitFor(() => expect(screen.getByTestId('photo-error')).toHaveTextContent(/Brak dostępu do aparatu/));
    expect(camera).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('photo-open-settings'));
    expect(openSettings).toHaveBeenCalled();
  });

  it('disables every action while uploading, so nothing is sent twice', async () => {
    let finish: (value: { error: null }) => void = () => {};
    upload.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await renderScreen();
    await fireEvent.press(screen.getByTestId('photo-gallery'));
    await waitFor(() => expect(screen.getByTestId('photo-progress')).toBeOnTheScreen());
    expect(screen.getByTestId('photo-gallery').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('photo-camera').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('photo-gallery'));
    expect(gallery).toHaveBeenCalledTimes(1);
    await act(async () => finish({ error: null }));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('removes the photo only after confirmation', async () => {
    currentPath = 'me/old.jpg';
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen();
    await waitFor(() => expect(screen.getByTestId('photo-remove')).toBeOnTheScreen());
    await fireEvent.press(screen.getByTestId('photo-remove'));
    expect(alert.mock.calls[0][0]).toBe('Usunąć zdjęcie?');
    expect(rpc).not.toHaveBeenCalledWith('remove_avatar');

    const confirm = alert.mock.calls[0][2]?.find((b) => b.style === 'destructive');
    await act(async () => confirm?.onPress?.());
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(rpc).toHaveBeenCalledWith('remove_avatar');
    expect(remove).toHaveBeenCalledWith(['me/old.jpg']);
  });
});
