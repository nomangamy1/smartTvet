import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RegisterPage from './RegisterPage';
import api from '../api';

jest.mock('../api', () => ({ get: jest.fn(), post: jest.fn() }));

let container;
let root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  api.get.mockResolvedValue({ data: { programmes: [{
    id: 1, name: 'Agriculture', code: 'AGR', department: 'Agriculture',
    interests: ['Renewable Energy', 'Soil Science', 'Agricultural Machinery'],
    intakes: [{ month: 'JAN', year: 2027 }],
  }] } });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.resetAllMocks();
});

async function renderPage() {
  await act(async () => root.render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/" element={<div>Home page</div>} />
        <Route path="/login" element={<div>Login page</div>} />
      </Routes>
    </MemoryRouter>
  ));
}

function clickButton(text) {
  act(() => Simulate.click([...container.querySelectorAll('button')].find(button => button.textContent.includes(text))));
}

function enterPersonalDetails() {
  const values = {
    first_name: 'Sample', last_name: 'Student', admission_number: 'AGR001',
    email: 'student@example.test', password: 'Password123!', confirmPassword: 'Password123!',
    phone_number: '0700000000',
  };
  for (const [name, value] of Object.entries(values)) {
    act(() => Simulate.change(container.querySelector(`[name="${name}"]`), { target: { name, value } }));
  }
  act(() => Simulate.submit(container.querySelector('form')));
}

function enterProgramme() {
  act(() => Simulate.change(container.querySelector('[name="programme_id"]'), { target: { value: '1' } }));
  act(() => Simulate.change(container.querySelector('[name="intake"]'), { target: { value: 'JAN-2027' } }));
  act(() => Simulate.submit(container.querySelector('form')));
}

test('back buttons preserve personal details, programme and interests', async () => {
  await renderPage();
  enterPersonalDetails();
  enterProgramme();
  act(() => Simulate.click([...container.querySelectorAll('button')].find(item => item.textContent === 'Renewable Energy')));
  clickButton('Back to programme');
  expect(container.querySelector('[name="programme_id"]').value).toBe('1');
  expect(container.querySelector('[name="intake"]').value).toBe('JAN-2027');
  expect(container.querySelector('a[href="/login"]')).not.toBeNull();
  clickButton('Back to personal details');
  expect(container.querySelector('[name="first_name"]').value).toBe('Sample');
  expect(container.querySelector('[name="password"]').value).toBe('Password123!');
  act(() => Simulate.submit(container.querySelector('form')));
  act(() => Simulate.submit(container.querySelector('form')));
  api.post.mockResolvedValue({ data: {} });
  await act(async () => clickButton('Finalize Registration'));
  expect(api.post).toHaveBeenCalledWith('/students/register/direct/', expect.objectContaining({
    fields_of_interest: ['Renewable Energy'], programme: 1, intake_month: 'JAN', intake_year: 2027,
  }));
  expect(container.textContent).toContain('Registration Complete');
  expect([...container.querySelectorAll('button')].some(button => button.textContent.includes('Back to'))).toBe(false);
});

test.each([
  ['/', 'Home page'],
  ['/login', 'Login page'],
])('registration link navigates to %s', async (href, destination) => {
  await renderPage();
  await act(async () => Simulate.click(container.querySelector(`a[href="${href}"]`), { button: 0 }));
  expect(container.textContent).toContain(destination);
});

test('navigation is unavailable while registration is being submitted', async () => {
  let finish;
  api.post.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  await renderPage();
  enterPersonalDetails();
  enterProgramme();
  act(() => Simulate.click([...container.querySelectorAll('button')].find(item => item.textContent === 'Renewable Energy')));
  clickButton('Finalize Registration');
  expect([...container.querySelectorAll('button')].find(button => button.textContent.includes('Back to')).disabled).toBe(true);
  expect(container.querySelector('a[href="/login"]')).toBeNull();
  await act(async () => finish({ data: {} }));
  expect(container.textContent).toContain('Registration Complete');
});
