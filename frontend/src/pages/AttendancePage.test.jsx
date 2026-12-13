import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import AttendancePage from './AttendancePage';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn(), delete: jest.fn() }));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'HOD' } }) }));
jest.mock('../components/DashboardLayout', () => ({ children, title }) => <div><h1>{title}</h1>{children}</div>);

let container;
let root;
const session = {
  id: 1, unit_code: 'U1', session_type_display: 'Theory', date: '2027-01-01',
  class_code: 'COM27', module_name: 'Module 1', trainer_name: 'Trainer', attendance_count: 2,
  present: 1, absent: 1, late: 0, excused: 0,
};
const roster = { roster: [
  { student_id: 1, full_name: 'First', admission_number: '001', current_status: 'PRESENT' },
  { student_id: 2, full_name: 'Second', admission_number: '002', current_status: 'ABSENT' },
] };
const button = text => [...container.querySelectorAll('button')].find(item => item.textContent.includes(text));

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  api.get.mockImplementation(url => {
    if (url === '/attendance/department/') return Promise.resolve({ data: [session] });
    if (url === '/attendance/sessions/1/roster/') return Promise.resolve({ data: roster });
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
  api.post.mockResolvedValue({ data: {} });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

test('HOD sees recorded department totals and can update a register', async () => {
  await act(async () => { root.render(<AttendancePage departmentView />); });
  expect(container.textContent).toContain('present: 1 · late: 0 · absent: 1 · excused: 0');
  expect(container.textContent).toContain('COM27');
  expect(api.get).not.toHaveBeenCalledWith('/attendance/dropout-risk/');
  await act(async () => { Simulate.click(button('Edit Register')); });
  expect(container.textContent).toContain('First');
  expect(container.textContent).toContain('Second');
  await act(async () => { Simulate.click(button('Save Attendance')); });
  expect(api.post).toHaveBeenCalledWith('/attendance/mark/', {
    session_id: 1,
    checkin_revision: null,
    records: [{ student_id: 1, status: 'PRESENT' }, { student_id: 2, status: 'ABSENT' }],
  });

});

test('check-ins are shown for review and cannot be saved while open', async () => {
  api.get.mockImplementation(url => url === '/attendance/department/'
    ? Promise.resolve({ data: [session] })
    : Promise.resolve({ data: { checkin_open: true, checkin_revision: 3, roster: [
      { ...roster.roster[0], current_status: null, checked_in_at: '2027-01-01T10:00:00Z' },
      { ...roster.roster[1], current_status: null },
    ] } }));
  await act(async () => { root.render(<AttendancePage departmentView />); });
  await act(async () => { Simulate.click(button('Edit Register')); });
  expect(container.textContent).toContain('Checked in');
  expect(container.textContent).toContain('Save Attendance (1/2)');
  expect(button('Save Attendance').disabled).toBe(true);
});

test('opening check-in displays a QR code and the manual code', async () => {
  let open = false;
  api.get.mockImplementation(url => url === '/attendance/department/'
    ? Promise.resolve({ data: [session] })
    : Promise.resolve({ data: { ...roster, checkin_open: open, checkin_revision: open ? 1 : null } }));
  api.post.mockImplementation(() => {
    open = true;
    return Promise.resolve({ data: { code: 'ABCDEF1234567890', expires_at: '2027-01-01T10:00:00Z' } });
  });
  await act(async () => { root.render(<AttendancePage departmentView />); });
  await act(async () => { Simulate.click(button('Edit Register')); });
  await act(async () => { Simulate.click(button('Open or replace code')); });
  expect(api.post).toHaveBeenCalledWith('/attendance/sessions/1/check-in-window/', { minutes: 5 });
  expect(container.querySelector('svg')).not.toBeNull();
  expect(container.textContent).toContain('ABCDEF1234567890');
  expect(button('Save Attendance').disabled).toBe(true);
});

test('loading failure is not presented as an empty department', async () => {
  api.get.mockRejectedValue(new Error('Network failed'));
  await act(async () => { root.render(<AttendancePage departmentView />); });
  expect(container.querySelector('[role="alert"]').textContent).toContain('Could not load');
  expect(container.textContent).not.toContain('No attendance has been recorded');
});

test('a partially marked register cannot be saved', async () => {
  api.get.mockImplementation(url => url === '/attendance/department/'
    ? Promise.resolve({ data: [session] })
    : Promise.resolve({ data: { roster: [{ ...roster.roster[0], current_status: null }, roster.roster[1]] } }));
  await act(async () => { root.render(<AttendancePage departmentView />); });
  await act(async () => { Simulate.click(button('Edit Register')); });
  expect(button('Save Attendance').disabled).toBe(true);
});
