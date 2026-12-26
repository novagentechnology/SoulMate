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

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  return {
    ...actual,
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) => (
      <actual.SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 24, left: 0, right: 0, bottom: 16 },
        }}
      >
        {children}
      </actual.SafeAreaProvider>
    ),
  };
});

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
