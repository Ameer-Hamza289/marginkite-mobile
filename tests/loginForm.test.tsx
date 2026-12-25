import { AccessibilityInfo, Platform, TextInput } from 'react-native';

import { fireEvent, openApp, screen } from './support/app';

describe('the login form', () => {
  it('reads its error out to a screen reader', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await openApp();

    await fireEvent.press(await screen.findByRole('button', { name: 'Log in' }));

    expect(announce).toHaveBeenCalledWith('Enter your email and password.');
  });

  it('ripples on Android when the password is shown, like every other button', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await openApp();

    const show = await screen.findByRole('button', { name: 'Show password' });

    expect(show.props.nativeForegroundAndroid).toEqual(
      expect.objectContaining({ type: 'RippleAndroid' }),
    );
  });

  it('moves on to the password from the keyboard', async () => {
    const focus = jest.spyOn(TextInput.prototype as unknown as { focus: () => void }, 'focus');
    await openApp();

    await fireEvent(await screen.findByLabelText('Email'), 'submitEditing');

    expect(focus).toHaveBeenCalled();
  });

  it('shows the password on request, and hides it again', async () => {
    await openApp();
    const password = () => screen.getByLabelText('Password');
    await screen.findByLabelText('Password');
    expect(password()).toHaveProp('secureTextEntry', true);

    await fireEvent.press(screen.getByRole('button', { name: 'Show password' }));
    expect(password()).toHaveProp('secureTextEntry', false);

    await fireEvent.press(screen.getByRole('button', { name: 'Hide password' }));
    expect(password()).toHaveProp('secureTextEntry', true);
  });

  it('does not let the phone correct or underline the email', async () => {
    await openApp();

    const email = await screen.findByLabelText('Email');

    expect(email).toHaveProp('autoCorrect', false);
    expect(email).toHaveProp('spellCheck', false);
  });
});
