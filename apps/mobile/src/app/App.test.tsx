import React from 'react';
import { render, screen } from '@testing-library/react-native';

import App from './App';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    expoConfig: {
      extra: {
        appVariant: 'development',
      },
    },
  },
}));

describe('App welcome screen', () => {
  it('renders SoulMate brand identity, tagline, and authoritative variant', async () => {
    await render(<App />);

    expect(screen.getByRole('header', { name: 'SoulMate' })).toBeTruthy();
    expect(screen.getByText('Beyond Messages.')).toBeTruthy();
    expect(
      screen.getByText('Privacy-first real-time communication by NovaGen Technology.')
    ).toBeTruthy();
    expect(screen.getByText('Variant: development')).toBeTruthy();
  });

  it('exposes accessible emblem metadata for TalkBack', async () => {
    await render(<App />);

    expect(screen.getByRole('image', { name: 'SoulMate emblem' })).toBeTruthy();
  });
});
