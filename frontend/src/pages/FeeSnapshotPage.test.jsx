import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import FeeSnapshotPage from './FeeSnapshotPage';
import api from '../api';

let mockRole = 'STUDENT';
jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role: mockRole } }) }));
jest.mock('../components/DashboardLayout', () => ({ children }) => <div>{children}</div>);

let container;
let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.resetAllMocks(); });

test('student sees a dated snapshot or an explicit missing balance', async () => {
  mockRole = 'STUDENT';
  api.get.mockResolvedValue({ data: { balance: null, as_of: '2026-01-01' } });
  await act(async () => root.render(<FeeSnapshotPage />));
  expect(container.textContent).toContain('No balance is available');
  expect(container.textContent).toContain('not a live payment system');
});

test('registrar confirms replacement before uploading the complete cohort', async () => {
  mockRole = 'REGISTRAR';
  api.get.mockResolvedValue({ data: [{ id: 2, department: 'Computing', programme: 'ICT', programme_code: 'ICT', month: 'JAN', year: 2026 }] });
  api.post.mockResolvedValue({ data: { count: 1, as_of: '2026-01-01' } });
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true);
  await act(async () => root.render(<FeeSnapshotPage />));
  act(() => Simulate.change(container.querySelector('select'), { target: { value: '2' } }));
  act(() => Simulate.change(container.querySelector('input[type=date]'), { target: { value: '2026-01-01' } }));
  act(() => Simulate.change(container.querySelector('input[type=file]'), { target: { files: [new File(['x'], 'fees.csv')] } }));
  await act(async () => Simulate.submit(container.querySelector('form')));
  const body = api.post.mock.calls[0][1];
  expect(body.get('intake')).toBe('2');
  expect(body.get('as_of')).toBe('2026-01-01');
  expect(container.textContent).toContain('Snapshot saved for 1 students');
  confirm.mockRestore();
});
