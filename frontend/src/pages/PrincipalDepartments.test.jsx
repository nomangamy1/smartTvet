import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PrincipalDashboard from './PrincipalDashboard';
import DepartmentsPage from './DepartmentsPage';
import StaffManagementPage from './StaffManagementPage';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() }));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'PRINCIPAL' } }) }));
jest.mock('../components/DashboardLayout', () => ({ children }) => <div>{children}</div>);

let container;
let root;
const department = { id: 1, code: 'COM', name: 'Computing', hod: null, student_count: 0, trainer_count: 0, trainers: [], programmes: [] };

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  api.get.mockImplementation(url => {
    if (url === '/auth/dashboard/summary/') return Promise.resolve({ data: { hod_count: 0, department_count: 1, trainer_count: 0, student_count: 0 } });
    if (url === '/auth/departments/') return Promise.resolve({ data: [department] });
    return Promise.resolve({ data: [] });
  });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

test('dashboard displays the department count from the authenticated summary', async () => {
  await act(async () => { root.render(<MemoryRouter><PrincipalDashboard /></MemoryRouter>); });
  const card = [...container.querySelectorAll('h3')].find(item => item.textContent === 'DEPARTMENTS').parentElement;
  expect(card.textContent).toContain('1');
  expect(api.get).toHaveBeenCalledWith('/auth/dashboard/summary/');
});

test('department invitation opens staff form with HOD and department preselected', async () => {
  await act(async () => {
    root.render(<MemoryRouter initialEntries={['/dashboard/principal/departments']}><Routes>
      <Route path="/dashboard/principal/departments" element={<DepartmentsPage />} />
      <Route path="/dashboard/principal/staff" element={<StaffManagementPage />} />
    </Routes></MemoryRouter>);
  });
  const departmentItem = [...container.querySelectorAll('div')].find(item => item.textContent === 'Computing');
  await act(async () => { Simulate.click(departmentItem.parentElement.parentElement.parentElement); });
  const invite = [...container.querySelectorAll('button')].find(item => item.textContent === 'Invite HOD');
  expect(invite).toBeDefined();
  await act(async () => { Simulate.click(invite); });
  const selects = container.querySelectorAll('select');
  expect(selects[0].value).toBe('HOD');
  expect(selects[1].value).toBe('1');
  expect(container.textContent).not.toContain('This will replace the current HOD');
  const inputs = container.querySelectorAll('input');
  ['Head', 'Computing', 'head@example.test'].forEach((value, index) => {
    act(() => { Simulate.change(inputs[index], { target: { value } }); });
  });
  api.post.mockResolvedValue({ data: { message: 'Invitation sent.' } });
  const submit = [...container.querySelectorAll('button')].find(item => item.textContent.includes('Create Staff'));
  await act(async () => { Simulate.click(submit); });
  expect(api.post).toHaveBeenCalledWith('/auth/staff/', {
    first_name: 'Head', last_name: 'Computing', email: 'head@example.test', role: 'HOD', department_id: '1',
  });
});
