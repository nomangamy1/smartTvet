import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import NotificationBell from './NotificationBell';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn() }));

test('renders notifications in the dashboard without an undefined authentication context', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  api.get.mockResolvedValue({
    data: { unread_count: 1, notifications: [{ id: 1, title: 'Welcome', type: 'GENERAL', is_read: false, created_at: new Date().toISOString() }] },
  });

  await act(async () => { root.render(<MemoryRouter><NotificationBell /></MemoryRouter>); });
  act(() => { Simulate.click(container.querySelector('button')); });
  expect(container.textContent).toContain('Welcome');
  expect(api.get).toHaveBeenCalledWith('/auth/notifications/');

  act(() => root.unmount());
  container.remove();
});
