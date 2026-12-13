import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import StudentDashboard from './StudentDashboard';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn() }));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: {}, logout: jest.fn() }) }));
jest.mock('../components/DashboardLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('../components/AIAdvisor', () => () => null);
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));

test('a missing fee snapshot is not presented as a cleared account', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  api.get.mockImplementation(path => Promise.resolve({ data: path.includes('my-ledger') ? { balance: null } : {} }));
  await act(async () => root.render(<StudentDashboard />));
  expect(container.textContent).toContain('Fee snapshot balance');
  expect(container.textContent).not.toContain('Account Clear');
  expect(container.textContent).not.toContain('KES 0');
  act(() => root.unmount());
  container.remove();
});
