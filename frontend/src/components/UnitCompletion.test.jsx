import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import api from '../api';
import UnitCompletion from './UnitCompletion';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn() }));

test('assigned staff can mark a unit complete and reopen it', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  api.get.mockResolvedValue({ data: { completed: false } });
  api.post.mockResolvedValue({ data: { completed: true } });
  await act(async () => { root.render(<UnitCompletion selection="1/2" isStudent={false} />); });
  expect(container.textContent).toContain('Not marked complete');
  await act(async () => { Simulate.click(container.querySelector('button')); });
  expect(api.post).toHaveBeenCalledWith('/learning/workspaces/1/2/completion/', { completed: true });
  expect(container.textContent).toContain('Reopen unit');
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});
