import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import ProtectedFile from './ProtectedFile';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn() }));

test('downloads via the authenticated API and reports failures', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  api.get.mockRejectedValue(new Error('Forbidden'));
  await act(async () => root.render(<ProtectedFile path="/resources/1/file/" name="notes.pdf" />));
  await act(async () => Simulate.click(container.querySelector('button')));
  expect(api.get).toHaveBeenCalledWith('/resources/1/file/', { responseType: 'blob' });
  expect(container.querySelector('[role="alert"]').textContent).toContain('Unable to download');
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});
