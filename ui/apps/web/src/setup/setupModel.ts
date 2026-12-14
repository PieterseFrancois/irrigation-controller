// SPDX-License-Identifier: MIT
import { WifiFailure, type WifiNetwork } from '@irrigation/api';
import { signalQuality } from '../settings/controllerModel';

/** The screens of the first-run setup, in the order a person meets them. */
export enum SetupScreen {
  Welcome = 'Welcome',
  Networks = 'Networks',
  Hidden = 'Hidden',
  Password = 'Password',
  Zone = 'Zone',
  Time = 'Time',
  Name = 'Name',
  Review = 'Review',
  Connecting = 'Connecting',
  Failed = 'Failed',
  Connected = 'Connected',
}

/** Everything the person has chosen. Nothing is sent to the controller until Connect. */
export type SetupData = {
  ssid: string;
  /** Whether the network has a password. A network not in the list is taken to, unless it is chosen open. */
  secured: boolean;
  /** Typed by name, because it was not in the list. */
  hidden: boolean;
  /** Kept in memory only, for as long as the page is open, so a wrong one can be corrected. */
  password: string;
  rssi?: number;
  /** The name of the time zone, for example "Africa/Johannesburg". */
  zoneName?: string;
  /** The zone came from this device, not from a choice. */
  zoneFromDevice: boolean;
  date: string;
  time: string;
  /** The date or time was changed by hand, so it is not taken again from this device's clock. */
  timeEdited: boolean;
  /** Seconds to add to this device's clock to get the time that was confirmed. */
  skewSec: number;
  name: string;
};

export const EMPTY_SETUP: SetupData = {
  ssid: '',
  secured: true,
  hidden: false,
  password: '',
  zoneFromDevice: false,
  date: '',
  time: '',
  timeEdited: false,
  skewSec: 0,
  name: '',
};

/** The four steps shown to the person. The review after them is "Last step". */
export const SETUP_STEPS = [
  { title: 'Network', blurb: 'Choose your Wi-Fi' },
  { title: 'Time zone', blurb: 'Where you are' },
  { title: 'Check the time', blurb: 'Schedules rely on it', short: 'Time' },
  { title: 'Name', blurb: 'Optional' },
] as const;

/** Which of the four steps a screen belongs to, counting from 1. The review and the rest have none. */
export function stepNumber(screen: SetupScreen): 1 | 2 | 3 | 4 | undefined {
  switch (screen) {
    case SetupScreen.Networks:
    case SetupScreen.Hidden:
    case SetupScreen.Password:
      return 1;
    case SetupScreen.Zone:
      return 2;
    case SetupScreen.Time:
      return 3;
    case SetupScreen.Name:
      return 4;
    default:
      return undefined;
  }
}

export enum StepState {
  Done = 'Done',
  Current = 'Current',
  Upcoming = 'Upcoming',
}

/** Whether step `step` (1 to 4) is done, is the one in hand, or is still to come. */
export function stepState(screen: SetupScreen, step: number): StepState {
  const now = stepNumber(screen);
  if (now === undefined) {
    // The review and what follows it: everything is done. Before the first step, nothing is.
    return screen === SetupScreen.Welcome ? StepState.Upcoming : StepState.Done;
  }
  if (step < now) return StepState.Done;
  return step === now ? StepState.Current : StepState.Upcoming;
}

/** Where Continue goes from a network that has been chosen: a password if it has one. */
export const afterNetwork = (data: Pick<SetupData, 'secured'>): SetupScreen =>
  data.secured ? SetupScreen.Password : SetupScreen.Zone;

/** Where the back button goes from a screen. The first screen, and the ones after Connect, have none. */
export function backFrom(screen: SetupScreen, data: SetupData): SetupScreen | undefined {
  switch (screen) {
    case SetupScreen.Networks:
      return SetupScreen.Welcome;
    case SetupScreen.Hidden:
      return SetupScreen.Networks;
    case SetupScreen.Password:
      return data.hidden ? SetupScreen.Hidden : SetupScreen.Networks;
    case SetupScreen.Zone:
      return data.secured
        ? SetupScreen.Password
        : data.hidden
          ? SetupScreen.Hidden
          : SetupScreen.Networks;
    case SetupScreen.Time:
      return SetupScreen.Zone;
    case SetupScreen.Name:
      return SetupScreen.Time;
    case SetupScreen.Review:
      return SetupScreen.Name;
    default:
      return undefined;
  }
}

/** A Wi-Fi password is 8 to 63 characters. */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 63;
export const SSID_MAX = 32;

export function passwordProblem(password: string): string | undefined {
  if (password.length < PASSWORD_MIN)
    return `A Wi-Fi password is ${PASSWORD_MIN} to ${PASSWORD_MAX} characters.`;
  if (password.length > PASSWORD_MAX)
    return `A Wi-Fi password is ${PASSWORD_MIN} to ${PASSWORD_MAX} characters.`;
  return undefined;
}

/** A network's name is 1 to 32 characters. Spaces count, and are not trimmed away from the middle. */
export function ssidProblem(ssid: string): string | undefined {
  if (ssid.trim().length === 0) return 'Enter the name of your network.';
  if (ssid.length > SSID_MAX) return `A network name is up to ${SSID_MAX} characters.`;
  return undefined;
}

/** "Excellent", "Good", "Fair" or "Weak", from the signal strength. */
export const signalWord = (rssi: number): string =>
  signalQuality(rssi).label.replace(' signal', '');

/** "Excellent, secured" or "Good, open". */
export const networkSubtitle = (n: Pick<WifiNetwork, 'rssi' | 'secured'>): string =>
  `${signalWord(n.rssi)}, ${n.secured ? 'secured' : 'open'}`;

/** A network is chosen from the list, or typed by name. */
export function chooseNetwork(data: SetupData, network: WifiNetwork): SetupData {
  return {
    ...data,
    ssid: network.ssid,
    secured: network.secured,
    hidden: false,
    rssi: network.rssi,
    // A different network needs its own password.
    password: network.ssid === data.ssid ? data.password : '',
  };
}

export function typeNetwork(data: SetupData, ssid: string, secured: boolean): SetupData {
  return {
    ...data,
    ssid,
    secured,
    hidden: true,
    rssi: undefined,
    password: ssid === data.ssid && secured ? data.password : '',
  };
}

/** What went wrong, in two parts: the lead in bold, and what to do about it. */
export type FailureText = { lead: string; advice: string };

export function failureText(failure: WifiFailure | undefined): FailureText {
  switch (failure) {
    case WifiFailure.WrongPassword:
      return {
        lead: 'The password was not accepted.',
        advice: 'Check capitals, spaces and the number 0 versus the letter O. Then try again.',
      };
    case WifiFailure.NetworkNotFound:
      return {
        lead: 'The network could not be found.',
        advice:
          'Move the controller closer to your router. Make sure the network is 2.4 GHz and switched on.',
      };
    case WifiFailure.NoAddress:
      return {
        lead: 'Joined, but no address was given.',
        advice:
          'The router did not respond in time. Restart the router, wait a minute, then try again.',
      };
    default:
      return {
        lead: 'The network did not answer.',
        advice: 'It took too long. Move the controller closer to your router, then try again.',
      };
  }
}

/** "http://192.168.1.52" from an address. */
export const addressUrl = (address: string): string => `http://${address}`;

/** The seconds a join is given before the page stops waiting for it. */
export const JOIN_WAIT_SEC = 30;
export const JOIN_GIVE_UP_SEC = 45;

/** How far through the wait it is, from 0 to 1, for the bar. It never quite fills, it only waits. */
export function joinProgress(elapsedSec: number): number {
  return Math.min(0.96, Math.max(0, elapsedSec / JOIN_WAIT_SEC));
}

/**
 * The seconds to add to this device's clock to get the time the person confirmed. The controller is
 * set from this at Connect, which can be minutes after the time was confirmed.
 */
export function clockSkew(confirmedEpochSec: number, deviceNowSec: number): number {
  return Math.round(confirmedEpochSec - deviceNowSec);
}
