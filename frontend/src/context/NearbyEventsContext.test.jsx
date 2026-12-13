import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { NearbyEventsProvider, isDefinitelyNearby, useNearbyEvents } from './NearbyEventsContext';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn() }));
jest.mock('./AuthContext', () => ({ useAuth: () => ({ user: { id: 1, role: 'STUDENT' } }) }));

const event = { id: 1, title: 'Farm open day', venue: 'Farm', latitude: '0', longitude: '0', radius_metres: 100, ends_at: '2099-01-01T00:00:00Z' };
const position = (latitude, accuracy = 5) => ({ coords: { latitude, longitude: 0, accuracy }, timestamp: Date.now() });

function Controls() {
  const { enabled, enable, disable, error } = useNearbyEvents();
  return <><button onClick={enabled ? disable : enable}>{enabled ? 'Stop' : 'Enable'}</button><p>{error}</p></>;
}

test('geofence requires the entire accuracy range inside the radius', () => {
  expect(isDefinitelyNearby(event, position(0, 99))).toBe(true);
  expect(isDefinitelyNearby(event, position(0, 101))).toBe(false);
  expect(isDefinitelyNearby(event, position(0.001, 0))).toBe(false);
  expect(isDefinitelyNearby({ ...event, latitude: null }, position(0))).toBe(false);
  expect(isDefinitelyNearby(event, position(0, NaN))).toBe(false);
});

describe('foreground nearby alerts', () => {
  let container;
  let root;
  let watchSuccess;
  let watchError;
  let geo;

  beforeEach(async () => {
    global.IS_REACT_ACT_ENVIRONMENT = true;
    jest.useFakeTimers();
    geo = {
      watchPosition: jest.fn((success, error) => { watchSuccess = success; watchError = error; return 7; }),
      clearWatch: jest.fn(),
      getCurrentPosition: jest.fn(),
    };
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: geo });
    api.get.mockResolvedValue({ data: [event] });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root.render(<NearbyEventsProvider><Controls /></NearbyEventsProvider>));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  test('opt-in, once-per-visit alerts, cleanup, and no coordinates sent', async () => {
    expect(geo.watchPosition).not.toHaveBeenCalled();
    await act(async () => Simulate.click(container.querySelector('button')));
    expect(api.get).toHaveBeenCalledWith('/auth/campus-events/');
    await act(async () => watchSuccess(position(0)));
    expect(container.textContent).toContain('Farm open day');
    act(() => Simulate.click([...container.querySelectorAll('button')].find(button => button.textContent === 'Dismiss')));
    await act(async () => watchSuccess(position(0)));
    expect(container.textContent).not.toContain('Farm open day');
    act(() => Simulate.click(container.querySelector('button')));
    expect(geo.clearWatch).toHaveBeenCalledWith(7);
    expect(api.get.mock.calls.every(call => call.length === 1)).toBe(true);
  });

  test('denied permission remains visible even after events load', async () => {
    await act(async () => Simulate.click(container.querySelector('button')));
    await act(async () => watchError({ code: 1 }));
    expect(container.textContent).toContain('permission was denied');
    expect(geo.clearWatch).toHaveBeenCalledWith(7);
  });

  test('hidden tabs stop location monitoring and resume only when visible', async () => {
    await act(async () => Simulate.click(container.querySelector('button')));
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(geo.clearWatch).toHaveBeenCalledWith(7);
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    await act(async () => document.dispatchEvent(new Event('visibilitychange')));
    expect(geo.watchPosition).toHaveBeenCalledTimes(2);
    delete document.hidden;
  });

  test('cancelled events disappear from alerts on refresh', async () => {
    await act(async () => Simulate.click(container.querySelector('button')));
    await act(async () => watchSuccess(position(0)));
    expect(container.textContent).toContain('Farm open day');
    api.get.mockResolvedValue({ data: [] });
    await act(async () => jest.advanceTimersByTime(60000));
    expect(container.textContent).not.toContain('Farm open day');
    expect(geo.getCurrentPosition).toHaveBeenCalled();
  });

  test('unsupported location reports an error without making a request', async () => {
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: undefined });
    await act(async () => Simulate.click(container.querySelector('button')));
    expect(container.textContent).toContain('Location is unavailable');
    expect(api.get).not.toHaveBeenCalled();
  });
});
