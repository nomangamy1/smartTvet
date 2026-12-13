import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import WorkshopManagementPage from './WorkshopManagementPage';
import api from '../api';

let mockRole = 'HOD';
jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() }));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role: mockRole } }) }));
jest.mock('../components/DashboardLayout', () => ({ children }) => <div>{children}</div>);

test('HOD must acknowledge each overlap before linking a lesson', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  api.get.mockImplementation(path => Promise.resolve({ data: path.includes('spaces') ? [{ id: 1, name: 'Lab', code: 'L1', is_active: true }]
    : path.includes('timetable-lessons') ? [
      { id: 10, weekday: 0, start: '09:00:00', end: '10:00:00', class_code: 'A', unit: 'U', trainer: 'T', venue: 'Lab' },
      { id: 11, weekday: 0, start: '09:30:00', end: '10:30:00', class_code: 'B', unit: 'U', trainer: 'T', venue: 'Lab', workshop: 1 },
    ] : [] }));
  api.post.mockRejectedValueOnce({ response: { data: { conflicts: [11] } } }).mockResolvedValueOnce({});
  await act(async () => root.render(<WorkshopManagementPage />));
  act(() => Simulate.change(container.querySelector('[aria-label="Space for lesson 10"]'), { target: { value: '1' } }));
  await act(async () => Simulate.click([...container.querySelectorAll('button')].find(button => button.textContent === 'Link lesson')));
  expect(container.textContent).toContain('Lesson 11: B');
  const confirm = [...container.querySelectorAll('button')].find(button => button.textContent === 'Confirm and link');
  expect(confirm.disabled).toBe(true);
  act(() => Simulate.change(container.querySelector('input[type=checkbox]'), { target: { checked: true } }));
  await act(async () => Simulate.click(confirm));
  expect(api.post).toHaveBeenLastCalledWith('/workshop/timetable-lessons/10/link/', { workshop: '1', confirmed_conflicts: [11] });
  act(() => root.unmount());
  container.remove();
});
