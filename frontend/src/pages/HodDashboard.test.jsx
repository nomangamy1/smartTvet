import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import App from '../App';
import api from '../api';

let mockRole = 'HOD';
jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() }));
jest.mock('../context/AuthContext', () => ({
  AuthProvider: ({ children }) => children,
  useAuth: () => ({ user: { role: mockRole, first_name: 'Test' }, loading: false, logout: jest.fn() }),
}));
jest.mock('../components/NotificationBell', () => () => null);
jest.mock('./WorkshopPage', () => () => <div>Workshop page</div>);

let container;
let root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  mockRole = 'HOD';
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  api.get.mockImplementation(url => url === '/auth/departments/my/'
    ? Promise.resolve({ data: { name: 'Computing', code: 'COM', programmes: [] } })
    : Promise.resolve({ data: [] }));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

const button = text => [...container.querySelectorAll('button')].find(item => item.textContent.includes(text));

test('HOD landing page leads to academic management', async () => {
  window.history.pushState({}, '', '/dashboard/hod');
  await act(async () => { root.render(<App />); });
  expect(container.textContent).toContain('Head of Department Dashboard');
  expect(container.textContent).toContain('Computing (COM)');
  expect(container.textContent).not.toContain('Training Dashboard');
  await act(async () => { Simulate.click(button('Manage courses and classes')); });
  expect(window.location.pathname).toBe('/dashboard/hod/academic');
  expect(container.textContent).toContain('Application intakes');
});

test('department errors are displayed rather than shown as an empty department', async () => {
  api.get.mockRejectedValue({ response: { data: { error: 'Contact the Principal.' } } });
  window.history.pushState({}, '', '/dashboard/hod');
  await act(async () => { root.render(<App />); });
  expect(container.querySelector('[role="alert"]').textContent).toContain('Contact the Principal.');
});

test('HOD can access optional teaching tools and return to the HOD dashboard', async () => {
  window.history.pushState({}, '', '/dashboard/hod');
  await act(async () => { root.render(<App />); });
  await act(async () => { Simulate.click(button('Open teaching tools')); });
  expect(window.location.pathname).toBe('/dashboard/trainer');
  expect(container.textContent).toContain('Optional tools for HODs who also teach');
  expect(container.textContent).not.toContain('YOUR RESPONSIBILITIES');
  expect(api.get).not.toHaveBeenCalledWith('/competency/summary/me/');
  await act(async () => { Simulate.click(button('Dashboard')); });
  expect(window.location.pathname).toBe('/dashboard/hod');
});

test('HOD teaching tools open the permitted HOD workshop route', async () => {
  window.history.pushState({}, '', '/dashboard/trainer');
  await act(async () => { root.render(<App />); });
  await act(async () => { Simulate.click(button('Workshop')); });
  expect(window.location.pathname).toBe('/dashboard/hod/workshop');
  expect(container.textContent).toContain('Workshop page');
});

test('trainer keeps the trainer dashboard and cannot access the HOD dashboard', async () => {
  mockRole = 'TRAINER';
  window.history.pushState({}, '', '/dashboard/trainer');
  await act(async () => { root.render(<App />); });
  expect(container.textContent).toContain('Training Dashboard');
  await act(async () => { window.history.pushState({}, '', '/dashboard/hod'); window.dispatchEvent(new PopStateEvent('popstate')); });
  expect(window.location.pathname).toBe('/unauthorized');
});
