import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import api from '../api';
import PortfolioWorkspace from './PortfolioWorkspace';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('./ProtectedFile', () => ({ name }) => <span>Download {name}</span>);

let container;
let root;
const entry = {
  id: 8, title: 'CAT paper', evidence_type: 'CAT', student_name: 'Student',
  admission_number: 'ENG1', files: [{ id: 1, name: 'paper.pdf', url: '/learning/portfolio/files/1/' }], reviews: [],
};

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  api.get.mockResolvedValue({ data: [] });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

test('student uploads multiple files and sees saved evidence', async () => {
  api.post.mockResolvedValue({ data: entry });
  await act(async () => { root.render(<PortfolioWorkspace selection="1/2" isStudent />); });
  await act(async () => { Simulate.change(container.querySelector('input[maxlength="200"]'), { target: { value: 'CAT paper' } }); });
  const files = [new File(['page1'], 'one.jpg'), new File(['page2'], 'paper.pdf')];
  await act(async () => { Simulate.change(container.querySelector('input[type="file"]'), { target: { files } }); });
  await act(async () => { Simulate.submit(container.querySelector('form')); });
  const [url, body, config] = api.post.mock.calls[0];
  expect(url).toBe('/learning/workspaces/1/2/portfolio/');
  expect(body.getAll('files')).toHaveLength(2);
  expect(config.headers['Content-Type']).toBe('multipart/form-data');
  expect(container.textContent).toContain('Download paper.pdf');
  expect(container.textContent).toContain('Not reviewed');
});

test('trainer records a review', async () => {
  api.get.mockResolvedValue({ data: [entry] });
  api.post.mockResolvedValue({ data: { ...entry, reviews: [{ id: 2, author: 'Trainer', comment: 'Seen', created_at: '2027-01-01T10:00:00Z' }] } });
  await act(async () => { root.render(<PortfolioWorkspace selection="1/2" isStudent={false} />); });
  await act(async () => { Simulate.change(container.querySelector('textarea'), { target: { value: 'Seen' } }); });
  await act(async () => { Simulate.submit(container.querySelector('form')); });
  expect(api.post).toHaveBeenCalledWith('/learning/portfolio/8/reviews/', { comment: 'Seen' });
  expect(container.textContent).toContain('Reviewed by Trainer');
});

test('review records which linked curriculum criteria were checked', async () => {
  const entryWithCriteria = { ...entry, criteria: [{ id: 4, code: 'PC-1', statement: 'Criterion text' }] };
  api.get.mockResolvedValue({ data: [entryWithCriteria] });
  api.post.mockResolvedValue({ data: {
    ...entryWithCriteria, reviews: [{
      id: 3, author: 'Trainer', comment: 'Checked', created_at: '2027-01-01T10:00:00Z',
      criteria: [{ id: 4, code: 'PC-1' }],
    }],
  } });
  await act(async () => { root.render(<PortfolioWorkspace selection="1/2" isStudent={false} />); });
  await act(async () => {
    Simulate.change(container.querySelector('select[multiple]'), { target: { value: '4', selectedOptions: [{ value: '4' }] } });
  });
  await act(async () => { Simulate.submit(container.querySelector('form')); });
  expect(api.post).toHaveBeenCalledWith('/learning/portfolio/8/reviews/', { comment: '', criteria: [4] });
  expect(container.textContent).toContain('Criteria checked: PC-1');
});

test('history displays each entry under its original module and unit', async () => {
  api.get.mockResolvedValue({ data: [{
    ...entry, class_code: 'AGR-A', module_number: 1, module_name: 'Foundation',
    unit_code: 'AGR1', unit_name: 'Field work',
  }] });
  await act(async () => { root.render(<PortfolioWorkspace isStudent history />); });
  expect(api.get).toHaveBeenCalledWith('/learning/portfolio/');
  expect(container.textContent).toContain('AGR-A · Module 1: Foundation · AGR1 Field work');
  expect(container.textContent).toContain('Download paper.pdf');
  expect(container.querySelector('input[type="file"]')).toBeNull();
});

test('staff search sends all three identifiers and clears stale results when edited', async () => {
  api.get.mockResolvedValue({ data: [{
    ...entry, class_code: 'AGR-A', module_number: 1, module_name: 'Foundation',
    unit_code: 'AGR1', unit_name: 'Field work',
  }] });
  await act(async () => { root.render(<PortfolioWorkspace isStudent={false} search />); });
  expect(api.get).not.toHaveBeenCalled();
  const inputs = container.querySelectorAll('input');
  await act(async () => { Simulate.change(inputs[0], { target: { value: 'ENG1' } }); });
  await act(async () => { Simulate.change(inputs[1], { target: { value: 'AGR-A' } }); });
  await act(async () => { Simulate.change(inputs[2], { target: { value: 'AGR1' } }); });
  await act(async () => { Simulate.submit(container.querySelector('form')); });
  expect(api.get).toHaveBeenCalledWith('/learning/portfolio/search/', {
    params: { admission_number: 'ENG1', class_code: 'AGR-A', unit_code: 'AGR1' },
  });
  expect(container.textContent).toContain('AGR-A · Module 1: Foundation · AGR1 Field work');
  expect(container.textContent).toContain('Download paper.pdf');
  await act(async () => { Simulate.change(inputs[0], { target: { value: 'OTHER' } }); });
  expect(container.textContent).not.toContain('Download paper.pdf');
  api.get.mockResolvedValueOnce({ data: [] });
  await act(async () => { Simulate.submit(container.querySelector('form')); });
  expect(container.textContent).toContain('No accessible evidence matches this search.');
});
