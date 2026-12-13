import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import CampusEventsPage from './CampusEventsPage';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'HOD' } }) }));
jest.mock('../context/NearbyEventsContext', () => ({ useNearbyEvents: () => ({}) }));
jest.mock('../components/DashboardLayout', () => ({ children }) => <div>{children}</div>);

test('HOD publishes to their department and edits a manageable event', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const event = {
    id: 7, title: 'Farm open day', description: '', venue: 'Farm',
    starts_at: '2099-01-01T10:00:00Z', ends_at: '2099-01-01T11:00:00Z',
    latitude: null, longitude: null, radius_metres: null,
    audience_all: false, departments: [3], department_names: ['Agriculture'], can_manage: true,
  };
  api.get.mockImplementation(path => Promise.resolve({ data: path.includes('departments') ? [{ id: 3, name: 'Agriculture' }] : [event] }));
  api.post.mockResolvedValue({});
  api.put.mockResolvedValue({});
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => root.render(<CampusEventsPage />));
  expect(container.textContent).toContain('Agriculture');
  await act(async () => Simulate.click([...container.querySelectorAll('button')].find(button => button.textContent === 'Edit')));
  const title = container.querySelector('[name="title"]');
  act(() => Simulate.change(title, { target: { name: 'title', value: 'Farm fair' } }));
  await act(async () => Simulate.submit(container.querySelector('form')));
  expect(api.put).toHaveBeenCalledWith('/auth/campus-events/7/', expect.objectContaining({
    title: 'Farm fair', audience_all: false, departments: [3], latitude: null,
  }));
  expect(container.textContent).toContain('Publish an event');
  for (const [name, value] of Object.entries({
    title: 'New event', venue: 'Field', starts_at: '2099-01-02T10:00', ends_at: '2099-01-02T11:00',
  })) {
    act(() => Simulate.change(container.querySelector(`[name="${name}"]`), { target: { name, value } }));
  }
  await act(async () => Simulate.submit(container.querySelector('form')));
  expect(api.post).toHaveBeenCalledWith('/auth/campus-events/', expect.objectContaining({
    title: 'New event', audience_all: false, departments: [3],
  }));
  act(() => root.unmount());
  container.remove();
});
