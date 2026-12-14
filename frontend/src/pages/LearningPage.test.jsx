import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import LearningPage from './LearningPage';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn() }));
let mockRole = 'STUDENT';
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role: mockRole } }) }));
jest.mock('../components/DashboardLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('../components/ProtectedFile', () => ({ name }) => <span>Download {name}</span>);
jest.mock('../components/PortfolioWorkspace', () => () => <div>Portfolio</div>);
jest.mock('../components/UnitCompletion', () => () => <div>Unit completion</div>);
jest.mock('../components/UnitAssessments', () => () => <div>Assessments</div>);

let container;
let root;
const findButton = text => [...container.querySelectorAll('button')].find(item => item.textContent.includes(text));
const selection = { schedule: 1, unit: 2, class_code: 'AGR-A', module_name: 'Module 1', unit_code: 'AGR1', unit_name: 'Farming' };
const item = { id: 3, title: 'Crop plan', instructions: 'Describe a crop plan', due_at: null, previous_title: null, status: 'not_submitted' };

beforeEach(() => {
  mockRole = 'STUDENT';
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

test('student opens assigned work and submits a written response', async () => {
  let submitted = false;
  api.get.mockImplementation(path => {
    if (path === '/learning/workspaces/') return Promise.resolve({ data: [selection] });
    if (path === '/learning/workspaces/1/2/') return Promise.resolve({ data: {
      ...selection, resources: [{ id: 7, title: 'Guide', file_url: '/resources/7/file/', file_name: 'guide.pdf' }],
      tasks: [{ ...item, status: submitted ? 'submitted' : 'not_submitted' }],
    } });
    if (path === '/learning/workspaces/1/2/learning-plan/') return Promise.resolve({ data: { learning_plan: null, session_plans: [] } });
    if (path === '/learning/tasks/3/') return Promise.resolve({ data: {
      ...item, submissions: submitted ? [{ id: 8, attempt: 1, text: 'My crop plan', submitted_at: '2027-01-01T10:00:00Z', feedback: [] }] : [],
    } });
    throw new Error(path);
  });
  api.post.mockImplementation(() => { submitted = true; return Promise.resolve({ data: { id: 8 } }); });
  await act(async () => { root.render(<LearningPage />); });
  await act(async () => { Simulate.change(container.querySelector('select'), { target: { value: '1/2' } }); });
  expect(container.textContent).toContain('Download guide.pdf');
  await act(async () => { Simulate.click(findButton('Crop plan')); });
  await act(async () => { Simulate.change(container.querySelector('textarea'), { target: { value: 'My crop plan' } }); });
  await act(async () => { Simulate.submit(container.querySelector('form')); });
  const [url, body] = api.post.mock.calls[0];
  expect(url).toBe('/learning/tasks/3/submissions/');
  expect(body.get('text')).toBe('My crop plan');
  expect(container.textContent).toContain('My crop plan');
  expect(container.textContent).toContain('Submitted — awaiting feedback');
});

test('trainer can publish a linked task and give feedback', async () => {
  mockRole = 'TRAINER';
  api.get.mockImplementation(path => {
    if (path === '/learning/workspaces/') return Promise.resolve({ data: [selection] });
    if (path === '/learning/workspaces/1/2/') return Promise.resolve({ data: { ...selection, resources: [], tasks: [item] } });
    if (path === '/learning/workspaces/1/2/learning-plan/') return Promise.resolve({ data: { learning_plan: null, session_plans: [] } });
    if (path === '/learning/workspaces/1/2/portfolio-summary/') return Promise.resolve({ data: {
      summary: { total: 0, fully_uploaded: 0, partially_uploaded: 0, missing: 0, fully_uploaded_percent: 0, partially_uploaded_percent: 0, missing_percent: 0 },
      needs_attention: [],
    } });
    if (path === '/learning/tasks/4/') return Promise.resolve({ data: {
      ...item, id: 4, title: 'Crop project', submissions: [{ id: 8, attempt: 1, student_name: 'Learner', admission_number: 'AGR1', submitted_at: '2027-01-01T10:00:00Z', feedback: [] }],
    } });
    throw new Error(path);
  });
  api.post.mockImplementation(path => Promise.resolve({ data: path === '/learning/tasks/' ? { id: 4 } : {} }));
  await act(async () => { root.render(<LearningPage />); });
  await act(async () => { Simulate.change(container.querySelector('select'), { target: { value: '1/2' } }); });
  const publishForm = [...container.querySelectorAll('form')].find(form => form.textContent.includes('Publish a task'));
  const title = publishForm.querySelector('input[maxlength="200"]');
  const instructions = publishForm.querySelector('textarea');
  await act(async () => { Simulate.change(title, { target: { value: 'Crop project' } }); });
  await act(async () => { Simulate.change(instructions, { target: { value: 'Build your plan' } }); });
  await act(async () => { Simulate.change(publishForm.querySelector('select'), { target: { value: '3' } }); });
  await act(async () => { Simulate.submit(publishForm); });
  expect(api.post).toHaveBeenCalledWith('/learning/tasks/', expect.objectContaining({ title: 'Crop project', previous_task: '3' }));
  expect(container.textContent).toContain('Learner');
  const feedbackForm = [...container.querySelectorAll('form')].find(form => form.textContent.includes('Send feedback'));
  const feedback = feedbackForm.querySelector('textarea');
  await act(async () => { Simulate.change(feedback, { target: { value: 'Good start' } }); });
  await act(async () => { Simulate.submit(feedbackForm); });
  expect(api.post).toHaveBeenCalledWith('/learning/submissions/8/feedback/', { text: 'Good start' });
});

test('clearing the unit hides the previous workspace and task', async () => {
  api.get.mockImplementation(path => {
    if (path === '/learning/workspaces/') return Promise.resolve({ data: [selection] });
    if (path === '/learning/workspaces/1/2/') return Promise.resolve({ data: { ...selection, resources: [], tasks: [item] } });
    if (path === '/learning/workspaces/1/2/learning-plan/') return Promise.resolve({ data: { learning_plan: null, session_plans: [] } });
    if (path === '/learning/tasks/3/') return Promise.resolve({ data: { ...item, submissions: [] } });
    throw new Error(path);
  });
  await act(async () => { root.render(<LearningPage />); });
  await act(async () => { Simulate.change(container.querySelector('select'), { target: { value: '1/2' } }); });
  await act(async () => { Simulate.click(findButton('Crop plan')); });
  expect(container.textContent).toContain('Submit or revise your work');
  await act(async () => { Simulate.change(container.querySelector('select'), { target: { value: '' } }); });
  expect(container.textContent).not.toContain('Crop plan');
  expect(container.textContent).not.toContain('Submit or revise your work');
});
