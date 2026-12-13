import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import StudentCheckIn from './StudentCheckIn';
import api from '../api';

jest.mock('../api', () => ({ post: jest.fn() }));

test('scanned code is submitted for trainer review', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  api.post.mockResolvedValue({ data: { message: 'Your trainer must review the register.' } });
  await act(async () => root.render(<MemoryRouter initialEntries={['/dashboard/student/attendance#checkin=ABCDEF1234567890']}><StudentCheckIn /></MemoryRouter>));
  expect(container.querySelector('input').value).toBe('ABCDEF1234567890');
  await act(async () => Simulate.submit(container.querySelector('form')));
  expect(api.post).toHaveBeenCalledWith('/attendance/check-in/', { code: 'ABCDEF1234567890' });
  expect(container.querySelector('[role="status"]').textContent).toContain('trainer must review');
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});
