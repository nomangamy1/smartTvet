import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import ResourcesPage from './ResourcesPage';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() }));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'TRAINER' } }) }));
jest.mock('../components/DashboardLayout', () => ({ children }) => <div>{children}</div>);

let container;
let root;
const button = text => [...container.querySelectorAll('button')].find(item => item.textContent.includes(text));

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  api.get.mockImplementation(url => {
    if (url === '/resources/teaching-options/') return Promise.resolve({ data: [
      { id: 1, unit_code: 'U1', unit_name: 'Unit', classes: [{ id: 10, code: 'CLASS-A' }, { id: 11, code: 'CLASS-B' }] },
    ] });
    if (url === '/resources/unit/1/') return Promise.resolve({ data: [] });
    return Promise.reject(new Error('Unexpected request'));
  });
  api.post.mockResolvedValue({ data: {} });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

test('requires a class and sends selected classes with an uploaded resource', async () => {
  await act(async () => root.render(<ResourcesPage />));
  await act(async () => Simulate.click([...container.querySelectorAll('div')].find(el => el.textContent === 'U1')));
  await act(async () => Simulate.click(button('Upload Resource')));
  const title = container.querySelector('input[placeholder^="e.g."]');
  await act(async () => Simulate.change(title, { target: { value: 'Notes' } }));
  const type = container.querySelector('select');
  await act(async () => Simulate.change(type, { target: { value: 'LINK' } }));
  const url = container.querySelector('input[placeholder^="https"]');
  await act(async () => Simulate.change(url, { target: { value: 'https://example.test/notes' } }));
  await act(async () => Simulate.click(button('✓ Upload Resource')));
  expect(container.textContent).toContain('Select at least one class');
  const checkboxes = container.querySelectorAll('input[type="checkbox"]');
  await act(async () => Simulate.change(checkboxes[0], { target: { checked: true } }));
  await act(async () => Simulate.change(checkboxes[1], { target: { checked: true } }));
  await act(async () => Simulate.click(button('✓ Upload Resource')));
  expect(api.post).toHaveBeenCalledTimes(1);
  expect(api.post.mock.calls[0][1].getAll('class_ids')).toEqual(['10', '11']);
});

test('displays an error when teaching options cannot be loaded', async () => {
  api.get.mockRejectedValue(new Error('Network failed'));
  await act(async () => root.render(<ResourcesPage />));
  expect(container.textContent).toContain('Could not load teaching units');
});
