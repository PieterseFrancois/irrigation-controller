// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { WifiFailure } from '@irrigation/api';
import {
  EMPTY_SETUP,
  JOIN_WAIT_SEC,
  SetupScreen,
  StepState,
  addressUrl,
  afterNetwork,
  backFrom,
  chooseNetwork,
  clockSkew,
  failureText,
  joinProgress,
  networkSubtitle,
  passwordProblem,
  signalWord,
  ssidProblem,
  stepNumber,
  stepState,
  typeNetwork,
} from './setupModel';

describe('the steps', () => {
  it('numbers the four steps and leaves the rest without a number', () => {
    expect(stepNumber(SetupScreen.Networks)).toBe(1);
    expect(stepNumber(SetupScreen.Hidden)).toBe(1);
    expect(stepNumber(SetupScreen.Password)).toBe(1);
    expect(stepNumber(SetupScreen.Zone)).toBe(2);
    expect(stepNumber(SetupScreen.Time)).toBe(3);
    expect(stepNumber(SetupScreen.Name)).toBe(4);
    for (const s of [
      SetupScreen.Welcome,
      SetupScreen.Review,
      SetupScreen.Connecting,
      SetupScreen.Connected,
    ]) {
      expect(stepNumber(s)).toBeUndefined();
    }
  });

  it('says which steps are done, which is current and which is to come', () => {
    expect(stepState(SetupScreen.Zone, 1)).toBe(StepState.Done);
    expect(stepState(SetupScreen.Zone, 2)).toBe(StepState.Current);
    expect(stepState(SetupScreen.Zone, 3)).toBe(StepState.Upcoming);
    expect(stepState(SetupScreen.Welcome, 1)).toBe(StepState.Upcoming);
  });

  it('has every step done from the review on', () => {
    for (const s of [
      SetupScreen.Review,
      SetupScreen.Connecting,
      SetupScreen.Failed,
      SetupScreen.Connected,
    ]) {
      for (const step of [1, 2, 3, 4]) expect(stepState(s, step)).toBe(StepState.Done);
    }
  });
});

describe('moving between screens', () => {
  const secured = { ...EMPTY_SETUP, ssid: 'Home', secured: true };
  const open = { ...EMPTY_SETUP, ssid: 'Cafe', secured: false };
  const typed = { ...EMPTY_SETUP, ssid: 'Hidden', secured: true, hidden: true };

  it('asks for a password only for a secured network', () => {
    expect(afterNetwork(secured)).toBe(SetupScreen.Password);
    expect(afterNetwork(open)).toBe(SetupScreen.Zone);
  });

  it('goes back the way it came', () => {
    expect(backFrom(SetupScreen.Networks, secured)).toBe(SetupScreen.Welcome);
    expect(backFrom(SetupScreen.Hidden, typed)).toBe(SetupScreen.Networks);
    expect(backFrom(SetupScreen.Password, secured)).toBe(SetupScreen.Networks);
    expect(backFrom(SetupScreen.Password, typed)).toBe(SetupScreen.Hidden);
    expect(backFrom(SetupScreen.Zone, secured)).toBe(SetupScreen.Password);
    expect(backFrom(SetupScreen.Zone, open)).toBe(SetupScreen.Networks);
    expect(backFrom(SetupScreen.Zone, { ...typed, secured: false })).toBe(SetupScreen.Hidden);
    expect(backFrom(SetupScreen.Time, secured)).toBe(SetupScreen.Zone);
    expect(backFrom(SetupScreen.Name, secured)).toBe(SetupScreen.Time);
    expect(backFrom(SetupScreen.Review, secured)).toBe(SetupScreen.Name);
  });

  it('has no way back from the welcome, or once connecting has begun', () => {
    for (const s of [
      SetupScreen.Welcome,
      SetupScreen.Connecting,
      SetupScreen.Failed,
      SetupScreen.Connected,
    ]) {
      expect(backFrom(s, secured)).toBeUndefined();
    }
  });
});

describe('choosing a network', () => {
  it('keeps a password for the same network, and drops it for another', () => {
    const typedPassword = { ...EMPTY_SETUP, ssid: 'Home', password: 'secret123' };
    expect(chooseNetwork(typedPassword, { ssid: 'Home', rssi: -50, secured: true }).password).toBe(
      'secret123',
    );
    expect(chooseNetwork(typedPassword, { ssid: 'Other', rssi: -50, secured: true }).password).toBe(
      '',
    );
  });

  it('takes the signal and whether it is secured from the list', () => {
    const next = chooseNetwork(EMPTY_SETUP, { ssid: 'Cafe', rssi: -60, secured: false });
    expect(next).toMatchObject({ ssid: 'Cafe', secured: false, hidden: false, rssi: -60 });
  });

  it('takes a network typed by name as hidden, with no signal, and keeps no password for an open one', () => {
    const next = typeNetwork({ ...EMPTY_SETUP, ssid: 'X', password: 'secret123' }, 'Hidden', false);
    expect(next).toMatchObject({ ssid: 'Hidden', hidden: true, secured: false, password: '' });
    expect(next.rssi).toBeUndefined();
  });
});

describe('the checks', () => {
  it('wants a password of 8 to 63 characters', () => {
    expect(passwordProblem('1234567')).toBeDefined();
    expect(passwordProblem('12345678')).toBeUndefined();
    expect(passwordProblem('x'.repeat(63))).toBeUndefined();
    expect(passwordProblem('x'.repeat(64))).toBeDefined();
  });

  it('wants a network name of 1 to 32 characters', () => {
    expect(ssidProblem('   ')).toBeDefined();
    expect(ssidProblem('Home Fibre 2.4')).toBeUndefined();
    expect(ssidProblem('x'.repeat(33))).toBeDefined();
  });
});

describe('the words for a network', () => {
  it('names the signal and whether the network is secured', () => {
    expect(signalWord(-45)).toBe('Excellent');
    expect(signalWord(-58)).toBe('Good');
    expect(signalWord(-68)).toBe('Fair');
    expect(signalWord(-85)).toBe('Weak');
    expect(networkSubtitle({ rssi: -45, secured: true })).toBe('Excellent, secured');
    expect(networkSubtitle({ rssi: -60, secured: false })).toBe('Good, open');
  });

  it('says what went wrong and what to do for each failure', () => {
    expect(failureText(WifiFailure.WrongPassword).lead).toBe('The password was not accepted.');
    expect(failureText(WifiFailure.NetworkNotFound).lead).toBe('The network could not be found.');
    expect(failureText(WifiFailure.NoAddress).lead).toBe('Joined, but no address was given.');
    expect(failureText(WifiFailure.TimedOut).lead).toBe('The network did not answer.');
    expect(failureText(undefined).lead).toBe('The network did not answer.');
    for (const f of Object.values(WifiFailure))
      expect(failureText(f).advice.length).toBeGreaterThan(10);
  });

  it('writes an address as one to open', () => {
    expect(addressUrl('192.168.1.52')).toBe('http://192.168.1.52');
    expect(addressUrl('irrigation-a1b2.local')).toBe('http://irrigation-a1b2.local');
  });
});

describe('waiting to connect', () => {
  it('fills the bar over the wait and never quite fills it', () => {
    expect(joinProgress(0)).toBe(0);
    expect(joinProgress(JOIN_WAIT_SEC / 2)).toBeCloseTo(0.5, 6);
    expect(joinProgress(JOIN_WAIT_SEC * 3)).toBeLessThan(1);
    expect(joinProgress(-5)).toBe(0);
  });

  it("works out how far the confirmed time is from this device's clock", () => {
    expect(clockSkew(1_000_060, 1_000_000)).toBe(60);
    expect(clockSkew(999_000, 1_000_000)).toBe(-1000);
    expect(clockSkew(1_000_000, 1_000_000)).toBe(0);
  });
});
