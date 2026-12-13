import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import HODAdmissions from './HODAdmissions';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn(), patch: jest.fn() }));

let container;
let root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  api.get.mockResolvedValue({ data: [] });
  api.post.mockResolvedValue({ data: {} });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

test('creates a course through the HOD setup form', async () => {
  await act(async () => { root.render(<HODAdmissions />); });
  const form = container.querySelector('form');
  const inputs = form.querySelectorAll('input');
  act(() => { Simulate.change(inputs[0], { target: { value: 'Computer Science' } }); });
  act(() => { Simulate.change(inputs[1], { target: { value: 'CS' } }); });
  act(() => { Simulate.change(inputs[2], { target: { value: 'Level 6' } }); });
  await act(async () => { Simulate.submit(form); });
  expect(api.post).toHaveBeenCalledWith('/programmes/hod/courses/', {
    name: 'Computer Science', code: 'CS', level: 'Level 6',
  });
  expect(container.textContent).toContain('Course created.');
});

test('shows an error when the HOD setup cannot be loaded', async () => {
  api.get.mockRejectedValue({ response: { data: { detail: 'Not assigned to a department.' } } });
  await act(async () => { root.render(<HODAdmissions />); });
  expect(container.querySelector('[role="alert"]').textContent).toContain('Not assigned to a department.');
});

test('assigns selected course units to a class module', async () => {
  const responses = {
    '/programmes/hod/courses/': [{ id: 1, code: 'CS', name: 'Computing', level: 'Level 6' }],
    '/programmes/hod/intakes/': [{ id: 2, programme: 1, programme_name: 'Computing', month: 'SEP', year: 2027 }],
    '/programmes/hod/classes/': [{ id: 3, intake: 2, code: 'CS27', intake_label: 'CS SEP 2027', is_active: true }],
    '/programmes/hod/units/': [{ id: 4, programme: 1, unit_code: 'CS1', unit_name: 'Computing' }],
    '/programmes/hod/schedules/': [],
    '/auth/hod/trainers/': [],
  };
  api.get.mockImplementation(url => Promise.resolve({ data: responses[url] }));
  await act(async () => { root.render(<HODAdmissions />); });
  const section = [...container.querySelectorAll('section')].find(item => item.querySelector('h2')?.textContent === 'Assign modules to classes');
  const form = section.querySelector('form');
  act(() => { Simulate.change(form.querySelector('select'), { target: { value: '3' } }); });
  const inputs = form.querySelectorAll('input');
  const values = ['1', 'Fundamentals', '2027-09-01', '2027-12-01', '2027-12-15'];
  values.forEach((value, index) => act(() => { Simulate.change(inputs[index], { target: { value } }); }));
  act(() => { Simulate.change(inputs[5], { target: { checked: true } }); });
  await act(async () => { Simulate.submit(form); });
  expect(api.post).toHaveBeenCalledWith('/programmes/hod/schedules/', {
    class_group: '3', module_number: '1', module_name: 'Fundamentals',
    start_date: '2027-09-01', end_date: '2027-12-01', exam_deadline: '2027-12-15', units: [4],
  });
  expect(container.textContent).toContain('Module assigned and students enrolled.');
});

test('assigns an active trainer as class teacher', async () => {
    const responses = {
      '/programmes/hod/courses/': [], '/programmes/hod/intakes/': [],
      '/programmes/hod/classes/': [{ id: 3, intake: 2, code: 'CS27', intake_label: 'CS SEP 2027', is_active: true, class_teacher: null }],
      '/programmes/hod/units/': [], '/programmes/hod/schedules/': [],
      '/auth/hod/trainers/': [{ id: 4, full_name: 'Trainer One', is_active: true }],
    };
    api.get.mockImplementation(url => Promise.resolve({ data: responses[url] }));
    api.patch.mockResolvedValue({ data: {} });
    await act(async () => { root.render(<HODAdmissions />); });
    const select = container.querySelector('[aria-label="Class teacher for CS27"]');
    await act(async () => { Simulate.change(select, { target: { value: '4' } }); });
    expect(api.patch).toHaveBeenCalledWith('/programmes/hod/classes/3/', { class_teacher: '4' });
});
