import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import StaffManagementPage from './StaffManagementPage';
import SetPasswordPage from './SetPasswordPage';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn(), delete: jest.fn() }));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'PRINCIPAL' } }) }));
jest.mock('../components/DashboardLayout', () => ({ children }) => <div>{children}</div>);

let container;
let root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  api.get.mockImplementation(url => Promise.resolve({ data: url === '/auth/principal-transfer/' ? { pending: null } : [] }));
  api.post.mockResolvedValue({ data: { message: 'Invitation sent.' } });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

test('principal sends an invitation with the selected former role', async () => {
  await act(async () => { root.render(<MemoryRouter><StaffManagementPage /></MemoryRouter>); });
  const tab = [...container.querySelectorAll('button')].find(button => button.textContent === 'Principal handover');
  await act(async () => { Simulate.click(tab); });
  const form = container.querySelector('form');
  const inputs = form.querySelectorAll('input');
  ['new@example.test', 'New', 'Principal'].forEach((value, index) => {
    act(() => { Simulate.change(inputs[index], { target: { value } }); });
  });
  act(() => { Simulate.change(form.querySelector('select'), { target: { value: 'REGISTRAR' } }); });
  await act(async () => { Simulate.submit(form); });
  expect(api.post).toHaveBeenCalledWith('/auth/principal-transfer/', {
    email: 'new@example.test', first_name: 'New', last_name: 'Principal',
    previous_role: 'REGISTRAR', previous_department_id: null,
  });
});

test('invitation acceptance submits to the handover endpoint', async () => {
  await act(async () => {
    root.render(<MemoryRouter initialEntries={['/set-password?transfer=token123']}><SetPasswordPage /></MemoryRouter>);
  });
  const inputs = container.querySelectorAll('input');
  inputs.forEach(input => act(() => { Simulate.change(input, { target: { value: 'Strong-Password-123!' } }); }));
  await act(async () => { Simulate.submit(container.querySelector('form')); });
  expect(api.post).toHaveBeenCalledWith('/auth/principal-transfer/accept/', { token: 'token123', password: 'Strong-Password-123!' });
  expect(container.textContent).toContain('Handover complete.');
});
