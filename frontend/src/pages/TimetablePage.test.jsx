import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import TimetablePage from './TimetablePage';
import api from '../api';

let mockRole = 'STUDENT';
jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role: mockRole } }) }));
jest.mock('../components/DashboardLayout', () => ({ children }) => <div>{children}</div>);

let root;
let container;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  api.get.mockImplementation(path => Promise.resolve({ data: path.includes('options')
    ? { classes: [], units: [], trainers: [] }
    : { week_start: '2027-01-11', week_end: '2027-01-17', lessons: [
      { date: '2027-01-11', start: '09:00', end: '10:00', unit_name: 'Farm Safety', unit_code: 'AG1', class_code: 'A27', trainer: 'Trainer', venue: 'Farm' },
    ] } }));
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

test('student sees their weekly lessons without publisher controls', async () => {
  mockRole = 'STUDENT';
  await act(async () => root.render(<TimetablePage />));
  expect(container.textContent).toContain('Farm Safety');
  expect(container.textContent).toContain('Monday · 2027-01-11');
  expect(container.textContent).not.toContain('Import department timetable');
  await act(async () => Simulate.click([...container.querySelectorAll('button')].find(item => item.textContent === 'Next week')));
  expect(api.get).toHaveBeenLastCalledWith('/programmes/timetable/my-week/', { params: { week: '2027-01-18' } });
  await act(async () => Simulate.change(container.querySelector('input[type="date"]'), { target: { value: '2026-09-07' } }));
  expect(api.get).toHaveBeenLastCalledWith('/programmes/timetable/my-week/', { params: { week: '2026-09-07' } });
});

test('HOD reviews and confirms imported lessons before publishing', async () => {
  mockRole = 'HOD';
  const row = { day: 'Monday', start: '09:00', end: '10:00', class_code: 'A27', unit_code: 'AG1', trainer_email: 'trainer@example.test', venue: 'Farm' };
  api.post.mockImplementation(path => Promise.resolve({ data: path.includes('preview') ? { rows: [{ values: row, errors: {} }] }
    : path.includes('validate') ? { conflicts: [] } : {} }));
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true);
  await act(async () => root.render(<TimetablePage />));
  const file = new File(['mock'], 'sample.pdf', { type: 'application/pdf' });
  act(() => Simulate.change(container.querySelector('input[type="file"]'), { target: { files: [file] } }));
  await act(async () => Simulate.submit(container.querySelector('form')));
  expect(container.textContent).toContain('Review and correct every lesson');
  expect([...container.querySelectorAll('button')].find(item => item.textContent === 'Publish timetable').disabled).toBe(true);
  const dates = container.querySelectorAll('form input[type="date"]');
  act(() => Simulate.change(dates[0], { target: { value: '2027-01-01' } }));
  act(() => Simulate.change(dates[1], { target: { value: '2027-03-31' } }));
  await act(async () => Simulate.click([...container.querySelectorAll('button')].find(item => item.textContent === 'Check lessons and clashes')));
  act(() => Simulate.change(container.querySelector('input[type="checkbox"]'), { target: { checked: true } }));
  await act(async () => Simulate.submit(container.querySelectorAll('form')[1]));
  expect(api.post).toHaveBeenCalledWith('/programmes/timetable/publish/', {
    starts_on: '2027-01-01', ends_on: '2027-03-31', rows: [row], confirmed_conflicts: [],
  });
  expect(container.textContent).toContain('Timetable published');
  confirm.mockRestore();
});

test('HOD selects a trainer and must confirm each clash after checking', async () => {
    mockRole = 'HOD';
    api.get.mockImplementation(path => Promise.resolve({ data: path.includes('options')
      ? { classes: [], units: [], trainers: [{ name: 'Jane Trainer', email: 'jane@example.test' }] }
      : { week_start: '2027-01-11', week_end: '2027-01-17', lessons: [] } }));
    const row = { day: 'Monday', start: '09:00', end: '10:00', class_code: 'A27', unit_code: 'AG1', trainer_email: '', venue: 'Farm' };
    api.post.mockImplementation(path => Promise.resolve({ data: path.includes('preview')
      ? { rows: [{ values: row, errors: {} }] }
      : { conflicts: [{ id: 'clash', detail: 'Trainer Jane: rows 1 and 2 overlap.' }] } }));
    await act(async () => root.render(<TimetablePage />));
    act(() => Simulate.change(container.querySelector('input[type="file"]'), { target: { files: [new File(['x'], 'x.pdf')] } }));
    await act(async () => Simulate.submit(container.querySelector('form')));
    const trainer = container.querySelector('[aria-label="Trainer email row 1"]');
    expect(trainer.textContent).toContain('Jane Trainer (jane@example.test)');
    act(() => Simulate.change(trainer, { target: { value: 'jane@example.test' } }));
    const dates = container.querySelectorAll('form input[type="date"]');
    act(() => Simulate.change(dates[0], { target: { value: '2027-01-01' } }));
    act(() => Simulate.change(dates[1], { target: { value: '2027-03-31' } }));
    await act(async () => Simulate.click([...container.querySelectorAll('button')].find(item => item.textContent === 'Check lessons and clashes')));
    expect(container.textContent).toContain('Trainer Jane: rows 1 and 2 overlap.');
    const checkboxes = container.querySelectorAll('input[type="checkbox"]');
    act(() => Simulate.change(checkboxes[1], { target: { checked: true } }));
    const publish = [...container.querySelectorAll('button')].find(item => item.textContent === 'Publish timetable');
    expect(publish.disabled).toBe(true);
    act(() => Simulate.change(checkboxes[0], { target: { checked: true } }));
    act(() => Simulate.change(checkboxes[1], { target: { checked: true } }));
    expect(publish.disabled).toBe(false);
    act(() => Simulate.change(container.querySelector('[aria-label="Venue row 1"]'), { target: { value: 'Lab' } }));
    expect(publish.disabled).toBe(true);
    expect(container.textContent).not.toContain('Trainer Jane: rows 1 and 2 overlap.');
});

test('grid source stays visible and duplicating a row requires review again', async () => {
  mockRole = 'HOD';
  const row = { day: 'Monday', start: '09:00', end: '10:00', class_code: 'A27', unit_code: '', trainer_email: '', venue: '' };
  api.post.mockResolvedValue({ data: { rows: [{
    values: row, errors: { unit_code: ['Required'] },
    source: { page: 2, row: 3, class_label: 'A27 / B27', text: 'LAB 7\nUNIT\nTRAINER' },
  }] } });
  await act(async () => root.render(<TimetablePage />));
  const file = new File(['mock'], 'grid.pdf', { type: 'application/pdf' });
  act(() => Simulate.change(container.querySelector('input[type="file"]'), { target: { files: [file] } }));
  await act(async () => Simulate.submit(container.querySelector('form')));
  expect(container.textContent).toContain('Page 2 · row 3 · A27 / B27');
  expect(container.textContent).toContain('LAB 7');
  act(() => Simulate.change(container.querySelector('input[type="checkbox"]'), { target: { checked: true } }));
  act(() => Simulate.click([...container.querySelectorAll('button')].find(item => item.textContent === 'Duplicate')));
  expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
  expect(container.querySelector('input[type="checkbox"]').checked).toBe(false);
  expect([...container.querySelectorAll('button')].find(item => item.textContent === 'Publish timetable').disabled).toBe(true);
});
