import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { supabase } from '@/lib/supabase';

import { useAvatarUrls, useRemoveAvatar, useSetAvatar } from '../hooks';

jest.mock('@/features/auth/hooks', () => ({
  useSession: () => ({ session: { user: { id: 'me' } } }),
  useSignOut: () => ({ mutate: jest.fn() }),
}));
jest.mock('../processing', () => ({
  prepareAvatar: jest.fn(async () => ({ uri: 'file:///out.jpg', data: new ArrayBuffer(8), size: 8 })),
  PhotoTooLargeError: class extends Error {},
}));

const rpc = jest.fn();
const createSignedUrls = jest.fn();
const upload = jest.fn();
const remove = jest.fn();
Object.assign(supabase, { rpc, storage: { from: () => ({ createSignedUrls, upload, remove }) } });

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

beforeEach(() => {
  jest.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  upload.mockResolvedValue({ error: null });
  remove.mockResolvedValue({ error: null });
});

describe('useAvatarUrls', () => {
  it('makes one RPC call and one sign call for many ids and returns a map', async () => {
    rpc.mockResolvedValue({ data: { a: 'a/1.jpg', b: 'b/2.jpg', c: 'c/3.jpg' }, error: null });
    createSignedUrls.mockResolvedValue({
      data: [
        { path: 'a/1.jpg', signedUrl: 'https://signed/a', error: null },
        { path: 'b/2.jpg', signedUrl: 'https://signed/b', error: null },
        // The caller may not read this one.
        { path: 'c/3.jpg', signedUrl: null, error: 'Object not found' },
      ],
      error: null,
    });
    // `d` has no photo: the RPC leaves it out.
    const { result } = await renderHook(() => useAvatarUrls(['d', 'b', 'a', 'c', 'a']), { wrapper });

    await waitFor(() => expect(result.current).toEqual({ a: 'https://signed/a', b: 'https://signed/b' }));
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('get_worker_avatars', { p_worker_ids: ['a', 'b', 'c', 'd'] });
    expect(createSignedUrls).toHaveBeenCalledTimes(1);
    expect(createSignedUrls).toHaveBeenCalledWith(['a/1.jpg', 'b/2.jpg', 'c/3.jpg'], 3600);
  });

  it('does not sign anything when nobody has a photo', async () => {
    rpc.mockResolvedValue({ data: {}, error: null });
    const { result } = await renderHook(() => useAvatarUrls(['a']), { wrapper });
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(result.current).toEqual({});
    expect(createSignedUrls).not.toHaveBeenCalled();
  });

  it('returns an empty map when signing fails', async () => {
    rpc.mockResolvedValue({ data: { a: 'a/1.jpg' }, error: null });
    createSignedUrls.mockResolvedValue({ data: null, error: new Error('boom') });
    const { result } = await renderHook(() => useAvatarUrls(['a']), { wrapper });
    await waitFor(() => expect(createSignedUrls).toHaveBeenCalled());
    expect(result.current).toEqual({});
  });

  it('asks for nothing without ids and for at most 100', async () => {
    rpc.mockResolvedValue({ data: {}, error: null });
    await renderHook(() => useAvatarUrls([]), { wrapper });
    expect(rpc).not.toHaveBeenCalled();
    await renderHook(() => useAvatarUrls(Array.from({ length: 120 }, (_, i) => `w${i}`)), { wrapper });
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(rpc.mock.calls[0][1].p_worker_ids).toHaveLength(100);
  });
});

describe('set and remove', () => {
  const invalidated = () => jest.spyOn(client, 'invalidateQueries');

  it('uploads into the own folder, sets the photo, deletes the old file and invalidates the avatars', async () => {
    rpc.mockResolvedValue({ data: 'me/old.jpg', error: null });
    const spy = invalidated();
    const { result } = await renderHook(() => useSetAvatar(), { wrapper });
    await act(() => result.current.mutateAsync('file:///in.jpg'));

    const [path, data, options] = upload.mock.calls[0];
    expect(path).toMatch(/^me\/avatar-\d+\.jpg$/);
    expect(data.byteLength).toBe(8);
    expect(options).toEqual({ contentType: 'image/jpeg', upsert: false });
    expect(rpc).toHaveBeenCalledWith('set_avatar', { p_path: path });
    expect(remove).toHaveBeenCalledWith(['me/old.jpg']);
    expect(spy).toHaveBeenCalledWith({ queryKey: ['avatars'] });
  });

  it('removes the photo, deletes the file and invalidates the avatars', async () => {
    rpc.mockResolvedValue({ data: 'me/old.jpg', error: null });
    const spy = invalidated();
    const { result } = await renderHook(() => useRemoveAvatar(), { wrapper });
    await act(() => result.current.mutateAsync());
    expect(rpc).toHaveBeenCalledWith('remove_avatar');
    expect(remove).toHaveBeenCalledWith(['me/old.jpg']);
    expect(spy).toHaveBeenCalledWith({ queryKey: ['avatars'] });
  });

  it('succeeds when deleting the old file fails, without logging the path', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    rpc.mockResolvedValue({ data: 'me/old.jpg', error: null });
    remove.mockResolvedValue({ error: { name: 'StorageApiError', message: 'me/old.jpg failed' } });
    const { result } = await renderHook(() => useRemoveAvatar(), { wrapper });
    await act(() => result.current.mutateAsync());
    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(JSON.stringify(warn.mock.calls)).not.toContain('old.jpg');
    warn.mockRestore();
  });
});
