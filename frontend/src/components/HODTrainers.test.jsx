import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import HODTrainers from './HODTrainers';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn(), patch: jest.fn() }));

test('invites a departmental trainer and displays the result', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  api.get.mockResolvedValue({ data: [] });
  api.post.mockResolvedValue({ data: { message: 'Trainer invitation sent.' } });
  await act(async () => { root.render(<HODTrainers />); });
  const inputs = container.querySelectorAll('input');
  ['New', 'Trainer', 'trainer@example.test'].forEach((value, i) => {
    act(() => { Simulate.change(inputs[i], { target: { value } }); });
  });
  await act(async () => { Simulate.submit(container.querySelector('form')); });
  expect(api.post).toHaveBeenCalledWith('/auth/hod/trainers/', { first_name: 'New', last_name: 'Trainer', email: 'trainer@example.test' });
  expect(container.textContent).toContain('Trainer invitation sent.');
  act(() => root.unmount());
  container.remove();
});
