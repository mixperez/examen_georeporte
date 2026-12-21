import { computed } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { NetworkService } from './network.service';

type StatusListener = (status: { connected: boolean }) => void;

// Mock de @capacitor/network: controlamos el estado inicial y disparamos
// los cambios de conexión a mano.
const network = vi.hoisted(() => ({
  connected: true,
  listener: undefined as StatusListener | undefined,
  event: '',
}));

vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(async () => ({
      connected: network.connected,
      connectionType: network.connected ? 'wifi' : 'none',
    })),
    addListener: vi.fn(async (event: string, listener: StatusListener) => {
      network.event = event;
      network.listener = listener;
      return { remove: vi.fn() };
    }),
  },
}));

describe('NetworkService', () => {
  function createService(connected: boolean): NetworkService {
    network.connected = connected;
    network.listener = undefined;
    return TestBed.inject(NetworkService);
  }

  function emit(connected: boolean) {
    network.listener?.({ connected });
  }

  it('starts online when the device has a connection', async () => {
    const service = createService(true);

    await vi.waitFor(() => expect(service.online()).toBe(true));
  });

  it('starts offline when the device has no connection', async () => {
    const service = createService(false);

    await vi.waitFor(() => expect(service.online()).toBe(false));
  });

  it('listens to the networkStatusChange event of the plugin', () => {
    createService(true);

    expect(network.event).toBe('networkStatusChange');
    expect(network.listener).toBeDefined();
  });

  it('switches from online to offline', async () => {
    const service = createService(true);
    await vi.waitFor(() => expect(service.online()).toBe(true));

    emit(false);

    expect(service.online()).toBe(false);
  });

  it('switches from offline back to online', async () => {
    const service = createService(false);
    await vi.waitFor(() => expect(service.online()).toBe(false));

    emit(true);

    expect(service.online()).toBe(true);
  });

  it('updates the values that depend on the signal (such as the connection chip)', async () => {
    const service = createService(true);
    await vi.waitFor(() => expect(service.online()).toBe(true));
    const chipLabel = computed(() => (service.online() ? 'En línea' : 'Sin conexión'));

    expect(chipLabel()).toBe('En línea');
    emit(false);
    expect(chipLabel()).toBe('Sin conexión');
    emit(true);
    expect(chipLabel()).toBe('En línea');
  });
});
