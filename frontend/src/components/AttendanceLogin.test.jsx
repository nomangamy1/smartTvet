import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import LoginPage from '../pages/LoginPage';

let mockUser = null;
const mockLogin = jest.fn();
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: mockUser, loading: false, login: mockLogin }) }));

function Destination() {
  const location = useLocation();
  return <div>{location.hash}</div>;
}

test('a scanned code survives student sign-in without redirecting elsewhere', async () => {
  mockLogin.mockImplementation(async () => {
    mockUser = { role: 'STUDENT', student_status: 'ACTIVE' };
    return mockUser;
  });
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => root.render(
    <MemoryRouter initialEntries={['/dashboard/student/attendance#checkin=ABCDEF1234567890']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard/student/attendance" element={<ProtectedRoute allowedRoles={['STUDENT']}><Destination /></ProtectedRoute>} />
      </Routes>
    </MemoryRouter>
  ));
  expect(container.textContent).toContain('Sign In');
  await act(async () => Simulate.submit(container.querySelector('form')));
  expect(container.textContent).toContain('#checkin=ABCDEF1234567890');
  act(() => root.unmount());
  container.remove();
  mockUser = null;
  jest.clearAllMocks();
});
