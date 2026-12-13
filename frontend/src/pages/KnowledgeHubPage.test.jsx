import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import KnowledgeHubPage from './KnowledgeHubPage';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'HOD' } }) }));
jest.mock('../components/DashboardLayout', () => ({ children }) => <div>{children}</div>);

test('staff assign an unassigned contribution before approving it', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  api.get.mockImplementation(url => {
    if (url === '/resources/my-units/') return Promise.resolve({ data: { units: [] } });
    if (url === '/resources/teaching-options/') return Promise.resolve({ data: [
      { id: 1, classes: [{ id: 10, code: 'CLASS-A' }] },
    ] });
    if (url === '/knowledge/moderation/') return Promise.resolve({ data: { contributions: [
      { id: 5, unit_id: 1, title: 'Old contribution', unit_code: 'U1', class_ids: [], class_codes: [],
        contribution_type: 'NOTE', author_name: 'Student', status: 'PENDING', created_at: '2027-01-01' },
    ] } });
    return Promise.reject(new Error('Unexpected request'));
  });
  api.post.mockResolvedValue({ data: { message: 'Class assigned.' } });
  const button = text => [...container.querySelectorAll('button')].find(item => item.textContent.includes(text));
  await act(async () => root.render(<KnowledgeHubPage />));
  await act(async () => Simulate.click(button('Moderation Queue')));
  expect(button('Approve').disabled).toBe(true);
  expect(container.textContent).toContain('Unassigned: hidden from students');
  await act(async () => Simulate.change(container.querySelector('select'), { target: { value: '10' } }));
  await act(async () => Simulate.click(button('Assign class')));
  expect(api.post).toHaveBeenCalledWith('/knowledge/5/moderate/', { action: 'assign', note: '', class_ids: [10] });
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});
