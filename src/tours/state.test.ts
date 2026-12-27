import { describe, expect, it } from "vitest";
import {
  autoPlayTick,
  closeTourSession,
  closedTourSession,
  nextStop,
  openTourPicker,
  prevStop,
  startTour,
  toggleAutoPlay,
} from "./state";

describe("guided tour state", () => {
  it("starts a tour on the first stop", () => {
    const started = startTour(closedTourSession(), "ring-of-fire", 6);
    expect(started.view).toBe("tour");
    expect(started.tourId).toBe("ring-of-fire");
    expect(started.stopIndex).toBe(0);
    expect(started.stopCount).toBe(6);
    expect(started.autoPlay).toBe(false);
    expect(started.ended).toBe(false);
  });

  it("opens the picker without keeping auto play on", () => {
    const touring = toggleAutoPlay(startTour(closedTourSession(), "rivers", 6));
    const picker = openTourPicker(touring);
    expect(picker.view).toBe("picker");
    expect(picker.autoPlay).toBe(false);
  });

  it("steps next and previous through the stops", () => {
    let session = startTour(closedTourSession(), "wonders", 6);
    session = nextStop(session);
    expect(session.stopIndex).toBe(1);
    session = nextStop(session);
    expect(session.stopIndex).toBe(2);
    session = prevStop(session);
    expect(session.stopIndex).toBe(1);
  });

  it("stays on the first stop when Back is pressed", () => {
    let session = startTour(closedTourSession(), "islands", 6);
    session = prevStop(session);
    expect(session.stopIndex).toBe(0);
  });

  it("stays on the last stop when Next is pressed", () => {
    let session = startTour(closedTourSession(), "islands", 6);
    session = nextStop(session);
    session = nextStop(session);
    session = nextStop(session);
    session = nextStop(session);
    session = nextStop(session);
    expect(session.stopIndex).toBe(5);
    session = nextStop(session);
    expect(session.stopIndex).toBe(5);
    expect(session.ended).toBe(false);
  });

  it("toggles auto play and ends it on the last stop", () => {
    let session = startTour(closedTourSession(), "deserts", 3);
    session = toggleAutoPlay(session);
    expect(session.autoPlay).toBe(true);
    session = autoPlayTick(session);
    expect(session.stopIndex).toBe(1);
    session = autoPlayTick(session);
    expect(session.stopIndex).toBe(2);
    session = autoPlayTick(session);
    expect(session.ended).toBe(true);
    expect(session.autoPlay).toBe(false);
    expect(session.stopIndex).toBe(2);
  });

  it("closes back to an empty session", () => {
    const started = startTour(closedTourSession(), "cities", 6);
    const closed = closeTourSession();
    expect(started.view).toBe("tour");
    expect(closed).toEqual(closedTourSession());
    expect(closed.view).toBe("closed");
    expect(closed.tourId).toBeNull();
  });

  it("starts over when auto play is pressed after the tour ends", () => {
    let session = startTour(closedTourSession(), "cities", 2);
    session = toggleAutoPlay(session);
    session = autoPlayTick(session);
    session = autoPlayTick(session);
    expect(session.ended).toBe(true);
    session = toggleAutoPlay(session);
    expect(session.autoPlay).toBe(true);
    expect(session.ended).toBe(false);
    expect(session.stopIndex).toBe(0);
  });

  it("starts over when play again is pressed on the last stop", () => {
    let session = startTour(closedTourSession(), "cities", 3);
    session = nextStop(session);
    session = nextStop(session);
    expect(session.stopIndex).toBe(2);
    expect(session.ended).toBe(false);
    session = toggleAutoPlay(session);
    expect(session.autoPlay).toBe(true);
    expect(session.stopIndex).toBe(0);
  });
});
