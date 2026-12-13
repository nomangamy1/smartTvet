import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import api from '../api';
import UnitAssessments from './UnitAssessments';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn() }));

let container;
let root;
const data = {
  criteria: [{ id: 2, code: 'PC-1', statement: 'Criterion statement', source_reference: 'Guide, p. 2' }],
  assessments: [{
    id: 1, title: 'CAT 1', assessment_date: '2027-02-01', max_score: '50.00',
    is_practical: true, criteria: [{ id: 2, code: 'PC-1', statement: 'Criterion statement' }],
  }],
  students: [{ id: 4, name: 'Learner', admission_number: 'ENG1', records: [
    { assessment: 1, history: [{ score: '35.00', author: 'Trainer', reason: '', created_at: '2027-02-01T10:00:00Z' }], evidence: [] },
  ], evidence: [{ id: 9, title: 'CAT paper', assessment: null, criteria: [] }] }],
};

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  api.get.mockResolvedValue({ data });
  api.post.mockResolvedValue({ data: {} });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

test('student sees marked count and links their evidence', async () => {
  await act(async () => { root.render(<UnitAssessments selection="1/2" isStudent portfolioVersion={0} />); });
  expect(container.textContent).toContain('Marked assessments: 1 / 3 minimum');
  expect(container.textContent).toContain('No linked evidence');
  await act(async () => { Simulate.change(container.querySelector('select'), { target: { value: '1' } }); });
  expect(api.post).toHaveBeenCalledWith('/learning/workspaces/1/2/assessment-evidence/', {
    entry: 9, assessment: 1, criteria: [2],
  });
  expect(container.textContent).toContain('PC-1');
});

test('trainer records a correction with a reason', async () => {
  await act(async () => { root.render(<UnitAssessments selection="1/2" isStudent={false} portfolioVersion={0} />); });
  const form = container.querySelectorAll('form')[1];
  await act(async () => { Simulate.change(form.querySelector('input[type="number"]'), { target: { value: '40' } }); });
  await act(async () => { Simulate.change(form.querySelector('input[maxlength="500"]'), { target: { value: 'Addition error' } }); });
  await act(async () => { Simulate.submit(form); });
  expect(api.post).toHaveBeenCalledWith('/learning/workspaces/1/2/assessments/1/marks/', {
    student: 4, score: '40', reason: 'Addition error',
  });
  expect(container.textContent).toContain('Mark recorded.');
});
