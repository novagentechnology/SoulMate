import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ErrorBoundary } from './ErrorBoundary';

function ThrowingChild({ shouldThrow }: { readonly shouldThrow: boolean }): React.JSX.Element {
  if (shouldThrow) {
    throw new Error('SECRET_INTERNAL_STACK_DETAIL');
  }
  return <Text>Recovered content</Text>;
}

describe('ErrorBoundary', () => {
  it('renders children normally when no error occurs', async () => {
    await render(
      <ErrorBoundary>
        <Text>Healthy content</Text>
      </ErrorBoundary>
    );

    expect(screen.getByText('Healthy content')).toBeTruthy();
  });

  it('catches render errors without leaking raw error details and resets on retry', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const onError = jest.fn();
    const onReset = jest.fn();
    function Wrapper(): React.JSX.Element {
      const [shouldThrow, setShouldThrow] = React.useState(true);
      return (
        <ErrorBoundary
          onError={onError}
          onReset={() => {
            setShouldThrow(false);
            onReset();
          }}
        >
          <ThrowingChild shouldThrow={shouldThrow} />
        </ErrorBoundary>
      );
    }

    try {
      await render(<Wrapper />);

      expect(screen.getByTestId('error-boundary-fallback')).toBeTruthy();
      expect(screen.getByRole('alert', { name: 'Something went wrong' })).toBeTruthy();
      expect(screen.queryByText(/SECRET_INTERNAL_STACK_DETAIL/)).toBeNull();
      expect(onError).toHaveBeenCalledTimes(1);

      await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
      expect(onReset).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Recovered content')).toBeTruthy();
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });
});
