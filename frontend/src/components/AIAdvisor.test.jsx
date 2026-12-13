import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import AIAdvisor from './AIAdvisor';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn(), delete: jest.fn() }));

test('assistant is disabled and users can view and delete saved chats', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  api.get.mockResolvedValue({ data: { count: 1, next: null, previous: null, results: [
    { id: 7, context: 'attendance', created_at: '2026-01-01T00:00:00Z', messages: [{ role: 'user', text: 'My question' }] },
  ] } });
  api.post.mockResolvedValue({});
  api.delete.mockResolvedValue({});
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true);
  await act(async () => { root.render(<AIAdvisor />); });
  expect(container.textContent).toContain('assistant is disabled');
  expect(api.post).not.toHaveBeenCalled();
  await act(async () => { Simulate.click(container.querySelector('button')); });
  expect(container.textContent).toContain('My question');
  expect(api.post).toHaveBeenCalledWith('/ai/usage/');
  await act(async () => { Simulate.click([...container.querySelectorAll('button')].find(button => button.textContent === 'Delete conversation')); });
  expect(api.delete).toHaveBeenCalledWith('/ai/conversations/7/');
  confirm.mockRestore();
  act(() => root.unmount());
  container.remove();
});
