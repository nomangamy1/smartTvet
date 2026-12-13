import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import CompetencyTracker from './competencyTracker';
import HODStudentResults from './HODStudentResults';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn() }));
let mockRole = 'HOD';
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role: mockRole } }) }));
jest.mock('../components/DashboardLayout', () => ({ children, title }) => <div><h1>{title}</h1>{children}</div>);

let container;
let root;
const button = text => [...container.querySelectorAll('button')].find(item => item.textContent.includes(text));
const page = (results, next = null) => ({ data: { results, next } });

beforeEach(() => {
  mockRole = 'HOD';
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

test('trainers can use assessments without requesting unscoped skill gaps', async () => {
  mockRole = 'TRAINER';
  api.get.mockImplementation(url => url === '/competency/my-students/'
    ? Promise.resolve(page([{ id: 4, name: 'Student One', admission_number: 'ENG1' }]))
    : Promise.resolve(page([])));
  await act(async () => { root.render(<CompetencyTracker />); });
  expect(container.textContent).toContain('Skill-gap reports are temporarily unavailable');
  expect(api.get).not.toHaveBeenCalledWith('/competency/skill-gaps/', expect.anything());
  await act(async () => { Simulate.click(button('New Assessment')); });
  expect(container.textContent).toContain('Student One');
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

test('tracker handles paginated competency responses and loads later pages', async () => {
  api.get.mockImplementation((url, config) => {
    if (url === '/competency/skill-gaps/' && config.params.page === 1) {
      return Promise.resolve(page([{ id: 1, student_name: 'First', severity: 'LOW' }], 'http://localhost/api/competency/skill-gaps/?page=2'));
    }
    if (url === '/competency/skill-gaps/') return Promise.resolve(page([{ id: 2, student_name: 'Second', severity: 'HIGH' }]));
    return Promise.resolve(page([]));
  });
  await act(async () => { root.render(<CompetencyTracker />); });
  await act(async () => { Simulate.click(button('AI Skill Gaps')); });
  expect(container.textContent).toContain('First');
  expect(container.textContent).toContain('Second');
  expect(api.get).toHaveBeenCalledWith('/competency/skill-gaps/', { params: { page: 2 } });
});

test('tracker displays an error instead of treating a failed response as empty', async () => {
  api.get.mockResolvedValue({ data: { unexpected: true } });
  await act(async () => { root.render(<CompetencyTracker />); });
  expect(container.querySelector('[role="alert"]').textContent).toContain('Could not load');
  expect(container.textContent).not.toContain('No assessments yet');
});

test('a teaching HOD selects a department student and submits a rubric assessment', async () => {
  api.get.mockImplementation(url => {
    if (url === '/competency/units/') return Promise.resolve(page([{
      id: 2, unit_code: 'U1', unit_name: 'Safety', passing_score: 70,
      criteria: [{ id: 3, name: 'Safety', category_display: 'Safety', max_score: 100, weight: 1 }],
    }]));
    if (url === '/competency/department/students/') return Promise.resolve(page([{ id: 4, name: 'Student One', admission_number: 'ENG1' }]));
    return Promise.resolve(page([]));
  });
  api.post.mockResolvedValue({ data: { is_competent: true, total_score: 80, result: 'COMPETENT' } });
  await act(async () => { root.render(<CompetencyTracker />); });
  await act(async () => { Simulate.click(button('New Assessment')); });
  const selects = container.querySelectorAll('select');
  await act(async () => { Simulate.change(selects[0], { target: { value: '4' } }); });
  await act(async () => { Simulate.change(selects[1], { target: { value: '2' } }); });
  const score = container.querySelector('input[placeholder="/ 100"]');
  await act(async () => { Simulate.change(score, { target: { value: '80' } }); });
  await act(async () => { Simulate.click(button('Submit Assessment')); });
  expect(api.post).toHaveBeenCalledWith('/competency/assessments/submit/', expect.objectContaining({
    student_id: 4, competency_unit_id: 2, scores: [{ criteria_id: 3, score: 80, assessor_comment: '' }],
  }));
  expect(container.textContent).toContain('COMPETENT');
});

test('HOD selects a student and sees competency and CDACC results separately', async () => {
  const student = { id: 1, name: 'Student One', admission_number: 'ENG1', programme_code: 'ENG', programme_name: 'Engineering', class_code: 'ENG27' };
  api.get.mockImplementation(url => url.endsWith('/students/')
    ? Promise.resolve(page([student]))
    : Promise.resolve({ data: {
      student,
      competency_assessments: [{ id: 1, unit_code: 'U1', unit_name: 'Safety', assessment_date: '2027-01-01', attempt_number: 1, total_score: 80, is_competent: true, status: 'SUBMITTED' }],
      cdacc_results: [{ id: 2, unit_code: 'U1', unit_name: 'Safety', series: 'July', grade_display: 'Pass', grade: 'P', score: null }],
    } }));
  await act(async () => { root.render(<HODStudentResults />); });
  await act(async () => { Simulate.click(button('View results')); });
  expect(container.textContent).toContain('Competency assessments');
  expect(container.textContent).toContain('80%');
  expect(container.textContent).toContain('Official CDACC results');
  expect(container.textContent).toContain('Pass (P)');
  expect(api.get).toHaveBeenCalledWith('/competency/department/students/1/results/');
});

test('HOD can navigate to the next page of department students', async () => {
  api.get.mockImplementation((url, config) => Promise.resolve(config.params.page === 1
    ? page([{ id: 1, name: 'First', admission_number: '1' }], '/?page=2')
    : page([{ id: 2, name: 'Second', admission_number: '2' }])));
  await act(async () => { root.render(<HODStudentResults />); });
  await act(async () => { Simulate.click(button('Next')); });
  expect(container.textContent).toContain('Second');
  expect(container.textContent).toContain('Page 2');
});
