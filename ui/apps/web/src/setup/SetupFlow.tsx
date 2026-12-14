// SPDX-License-Identifier: MIT
import { useEffect, useRef, useState } from 'preact/hooks';
import { ApiError, ErrorCode, WifiFailure, WifiJoinState } from '@irrigation/api';
import { controller } from '../lib/controller';
import { describeError } from '../settings/model';
import { findTimeZone } from '../settings/timeZones';
import { store } from '../store';
import { ConnectedStep, ConnectingStep, FailedStep } from './ConnectSteps';
import { LostBanner } from './LostBanner';
import { NameStep } from './NameStep';
import { HiddenStep, NetworksStep } from './NetworkSteps';
import { PasswordStep } from './PasswordStep';
import { ReviewStep } from './ReviewStep';
import { TimeStep } from './TimeStep';
import { WelcomeStep } from './WelcomeStep';
import { ZoneStep, deviceZoneName } from './ZoneStep';
import { EMPTY_SETUP, SetupScreen, backFrom, type SetupData } from './setupModel';

/** What comes after each screen when the person is going straight through. */
const NEXT: Partial<Record<SetupScreen, SetupScreen>> = {
  [SetupScreen.Password]: SetupScreen.Zone,
  [SetupScreen.Zone]: SetupScreen.Time,
  [SetupScreen.Time]: SetupScreen.Name,
  [SetupScreen.Name]: SetupScreen.Review,
};

/** The screens the controller can be lost on. Connecting and the ones after it expect the silence or are past it. */
const LOSABLE = new Set([
  SetupScreen.Welcome,
  SetupScreen.Networks,
  SetupScreen.Hidden,
  SetupScreen.Password,
  SetupScreen.Zone,
  SetupScreen.Time,
  SetupScreen.Name,
  SetupScreen.Review,
]);

const PASSWORD_PROBLEM =
  'That password did not work. Check it and try again. Passwords are case sensitive.';

/**
 * The first-run setup: a person on the controller's own hotspot chooses a network, a time zone, the
 * time and a name. Nothing is sent until Connect, and then the controller is told, in order, its time
 * zone, its clock, its name and the network to join.
 */
export function SetupFlow({
  initial,
}: {
  /** Where to start and what is already chosen. For tests and for looking at a screen. */
  initial?: { screen?: SetupScreen; data?: Partial<SetupData> };
}) {
  const [screen, setScreen] = useState(initial?.screen ?? SetupScreen.Welcome);
  const [data, setData] = useState<SetupData>({ ...EMPTY_SETUP, ...initial?.data });
  /** A change made from the review returns to it, instead of going on through the steps again. */
  const [toReview, setToReview] = useState(false);
  const [failure, setFailure] = useState<WifiFailure | undefined>();
  const [passwordProblem, setPasswordProblem] = useState<string | undefined>();
  const [problem, setProblem] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const wifi = store.wifi.data.value;
  const offline = !store.online.value;

  // The zone this device keeps is the first choice, once, when there is none yet.
  useEffect(() => {
    if (initial || data.zoneName) return;
    const name = deviceZoneName(store.nowSec.value);
    if (name) setData((d) => (d.zoneName ? d : { ...d, zoneName: name, zoneFromDevice: true }));
  }, []);

  // While connecting, the controller says how it went.
  const waitingSince = useRef(0);
  useEffect(() => {
    if (screen !== SetupScreen.Connecting || !wifi) return;
    if (wifi.join === WifiJoinState.Failed) {
      setFailure(wifi.failure);
      setScreen(SetupScreen.Failed);
    } else if (wifi.join === WifiJoinState.Joined) {
      setScreen(SetupScreen.Connected);
    }
  }, [wifi, screen]);

  const showBanner = offline && LOSABLE.has(screen);
  const banner = showBanner ? <LostBanner hotspotName={wifi?.hotspotName} /> : undefined;
  const common = { banner, dimmed: showBanner };

  function go(target: SetupScreen): void {
    // A network chosen again from the review skips the zone and the rest, which were already set.
    if (toReview && target === SetupScreen.Zone) {
      setToReview(false);
      setScreen(SetupScreen.Review);
      return;
    }
    setScreen(target);
  }

  const advance = (from: SetupScreen): void => {
    if (toReview) {
      setToReview(false);
      setScreen(SetupScreen.Review);
    } else setScreen(NEXT[from] ?? SetupScreen.Review);
  };

  const back = (from: SetupScreen): (() => void) | undefined => {
    const target = toReview ? SetupScreen.Review : backFrom(from, data);
    return target
      ? () => {
          setToReview(false);
          setScreen(target);
        }
      : undefined;
  };

  function edit(target: SetupScreen): void {
    setToReview(true);
    setScreen(target);
  }

  /** Ask the controller to join the network chosen. The answer comes back as events. */
  async function join(): Promise<void> {
    const status = await controller.joinWifi({
      ssid: data.ssid,
      ...(data.secured ? { password: data.password } : {}),
    });
    store.wifi.set(status);
    waitingSince.current = Date.now();
    setScreen(SetupScreen.Connecting);
  }

  /** Send everything, in order, then join. A step that fails stops it and says so on the review. */
  async function connect(): Promise<void> {
    const zone = data.zoneName ? findTimeZone(data.zoneName) : undefined;
    if (!zone) return;
    setBusy(true);
    setProblem(undefined);
    try {
      await controller.setTimeZone({ name: zone.name, posix: zone.posix });
      try {
        await controller.setClock(Math.floor(Date.now() / 1000) + data.skewSec);
      } catch (error) {
        // Network time already keeps the clock, so there is nothing to set.
        if (!(error instanceof ApiError && error.code === ErrorCode.ClockManagedByNetwork))
          throw error;
      }
      if (data.name) await controller.setControllerName(data.name);
      await join();
    } catch (error) {
      setProblem(describeError(error));
    } finally {
      setBusy(false);
    }
  }

  async function cancel(): Promise<void> {
    try {
      store.wifi.set(await controller.cancelWifi());
    } catch {
      // Already over, or the controller is out of reach. Either way the person goes back.
    }
    setScreen(SetupScreen.Review);
  }

  switch (screen) {
    case SetupScreen.Welcome:
      return <WelcomeStep go={go} {...common} />;
    case SetupScreen.Networks:
      return <NetworksStep data={data} setData={setData} go={go} back={back(screen)} {...common} />;
    case SetupScreen.Hidden:
      return <HiddenStep data={data} setData={setData} go={go} back={back(screen)} {...common} />;
    case SetupScreen.Password:
      return (
        <PasswordStep
          data={data}
          setData={setData}
          go={go}
          back={back(screen)}
          problem={passwordProblem}
          onContinue={() => {
            setPasswordProblem(undefined);
            advance(screen);
          }}
          {...common}
        />
      );
    case SetupScreen.Zone:
      return (
        <ZoneStep
          data={data}
          setData={setData}
          back={back(screen)}
          onContinue={() => advance(screen)}
          {...common}
        />
      );
    case SetupScreen.Time:
      return (
        <TimeStep
          data={data}
          setData={setData}
          back={back(screen)}
          onContinue={() => advance(screen)}
          {...common}
        />
      );
    case SetupScreen.Name:
      return (
        <NameStep
          data={data}
          setData={setData}
          back={back(screen)}
          onContinue={() => advance(screen)}
          {...common}
        />
      );
    case SetupScreen.Review:
      return (
        <ReviewStep
          data={data}
          back={back(screen)}
          edit={edit}
          problem={problem}
          busy={busy}
          onConnect={() => void connect()}
          {...common}
        />
      );
    case SetupScreen.Connecting:
      return (
        <ConnectingStep
          ssid={data.ssid}
          onCancel={() => void cancel()}
          onGiveUp={() => {
            void controller.cancelWifi().catch(() => undefined);
            setFailure(WifiFailure.TimedOut);
            setScreen(SetupScreen.Failed);
          }}
        />
      );
    case SetupScreen.Failed:
      return (
        <FailedStep
          failure={failure}
          onTryAgain={() => {
            if (failure === WifiFailure.WrongPassword && data.secured) {
              // The password is what needs another look, and then the review again.
              setPasswordProblem(PASSWORD_PROBLEM);
              setToReview(true);
              setScreen(SetupScreen.Password);
            } else {
              setBusy(true);
              void join()
                .catch((error) => {
                  setProblem(describeError(error));
                  setScreen(SetupScreen.Review);
                })
                .finally(() => setBusy(false));
            }
          }}
          onChooseAnother={() => {
            setToReview(false);
            setPasswordProblem(undefined);
            setScreen(SetupScreen.Networks);
          }}
        />
      );
    case SetupScreen.Connected:
      return (
        <ConnectedStep
          ssid={wifi?.ssid ?? data.ssid}
          address={wifi?.address}
          hostName={wifi?.hostName}
        />
      );
  }
}
