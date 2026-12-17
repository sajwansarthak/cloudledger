import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client.js';
import { AuthContext } from '../context/auth.js';
import { LoginPage } from './LoginPage.jsx';

function renderLogin(login) {
  render(
    <AuthContext.Provider value={{ user: null, status: 'ready', login }}>
      <MemoryRouter initialEntries={[{ pathname: '/login', state: { from: '/projects' } }]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/projects" element={<p>Projects page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('LoginPage', () => {
  it('validates before calling the API', async () => {
    const user = userEvent.setup();
    const login = vi.fn();
    renderLogin(login);

    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(login).not.toHaveBeenCalled();
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
  });

  it('logs in and returns to the page the user originally wanted', async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockResolvedValue();
    renderLogin(login);

    await user.type(screen.getByLabelText('Email'), ' ada@example.com ');
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(login).toHaveBeenCalledWith({ email: 'ada@example.com', password: 'password123' });
    expect(await screen.findByText('Projects page')).toBeInTheDocument();
  });

  it('shows the server error for wrong credentials', async () => {
    const user = userEvent.setup();
    renderLogin(vi.fn().mockRejectedValue(new ApiError(401, 'Invalid email or password')));

    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-password1');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('fills in the demo account', async () => {
    const user = userEvent.setup();
    renderLogin(vi.fn());

    await user.click(screen.getByRole('button', { name: 'Use demo account' }));

    expect(screen.getByLabelText('Email')).toHaveValue('demo@cloudledger.dev');
  });
});
