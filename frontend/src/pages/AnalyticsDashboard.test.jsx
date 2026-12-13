import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import AnalyticsDashboard from './AnalyticsDashboard';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn() }));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'TRAINER' } }) }));
jest.mock('../components/DashboardLayout', () => ({ children }) => <div>{children}</div>);

test('displays zero and explains scoped recorded figures', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  api.get.mockResolvedValue({ data: {
    scope: 'trainer', department: 'Computing',
    attendance: { start_date: '2027-01-01', end_date: '2027-01-30', total: 1, present: 0, late: 0, absent: 1, excused: 0, rate: 0 },
    competency: { total: 0, competent: 0, not_yet_competent: 0 },
  } });
  await act(async () => { root.render(<AnalyticsDashboard />); });
  expect(container.textContent).toContain('Attendance rate: 0%');
  expect(container.textContent).toContain('Your recorded sessions and assessments in Computing');
  expect(container.textContent).not.toContain('Active students');
  act(() => root.unmount());
  container.remove();
});

test('reports an analytics loading failure rather than showing empty data', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  api.get.mockRejectedValue({ response: { data: { detail: 'Not assigned to a department.' } } });
  await act(async () => { root.render(<AnalyticsDashboard />); });
  expect(container.querySelector('[role="alert"]').textContent).toContain('Not assigned to a department.');
  act(() => root.unmount());
  container.remove();
});
