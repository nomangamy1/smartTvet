import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import PrincipalAlumniPage from './PrincipalAlumniPage';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn() }));
jest.mock('../components/DashboardLayout', () => ({ children }) => <div>{children}</div>);

test('shows recorded completions without claiming verification', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  api.get.mockResolvedValue({ data: { count: 1, previous: null, next: null, results: [
    { id: 1, student_name: 'Example Student', admission_number: 'A1', programme: 'Computing', department: 'Computing', completion_date: null },
  ] } });
  await act(async () => { root.render(<PrincipalAlumniPage />); });
  expect(container.textContent).toContain('Recorded completions: 1');
  expect(container.textContent).toContain('not independently verified');
  expect(container.textContent).toContain('Example Student');
  expect(container.textContent).toContain('Not recorded');
  act(() => root.unmount());
  container.remove();
});
