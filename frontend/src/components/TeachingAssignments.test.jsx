import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import TeachingAssignments from './TeachingAssignments';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn(), delete: jest.fn() }));

test('assigns a trainer to a scheduled class and unit', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const data = {
    '/programmes/hod/schedules/': [{ id: 1, class_code: 'AGR-A', module_name: 'Module 1', units: [2] }],
    '/programmes/hod/units/': [{ id: 2, unit_code: 'AGR1', unit_name: 'Farming' }],
    '/auth/hod/trainers/': [{ id: 3, full_name: 'Test Trainer', is_active: true }],
    '/programmes/hod/teaching-assignments/': [],
  };
  api.get.mockImplementation(path => Promise.resolve({ data: data[path] }));
  api.post.mockResolvedValue({ data: {} });
  await act(async () => { root.render(<TeachingAssignments />); });
  const selects = container.querySelectorAll('select');
  act(() => { Simulate.change(selects[0], { target: { value: '1' } }); });
  act(() => { Simulate.change(selects[1], { target: { value: '2' } }); });
  act(() => { Simulate.change(selects[2], { target: { value: '3' } }); });
  await act(async () => { Simulate.submit(container.querySelector('form')); });
  expect(api.post).toHaveBeenCalledWith('/programmes/hod/teaching-assignments/', {
    schedule: '1', unit: '2', trainer: '3',
  });
  expect(container.textContent).toContain('Assignment updated.');
  act(() => root.unmount());
  container.remove();
});
