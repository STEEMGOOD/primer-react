import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the lyrics player with playlist and current song', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: /elige una cancion/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /505/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Aguacero/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Baticano/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /See You Again/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /WHERE SHE GOES/i })).toBeInTheDocument();
});
