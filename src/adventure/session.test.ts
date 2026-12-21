import { beforeEach, describe, expect, it } from "vitest";
import { getPlace, lastSpot, leaveResult, rememberSpot, setPlace, takeResult } from "./session";

beforeEach(() => { setPlace("village"); takeResult(); });
describe("between the board and the forest", () => {
  it("gives the result once", () => {
    expect(takeResult()).toBeNull();
    leaveResult({ station: "w1:nubb", outcome: "win", first: true, coins: 90, eloBefore: 1500, eloAfter: 1500, openedWorld: null });
    expect(takeResult()?.station).toBe("w1:nubb"); expect(takeResult()).toBeNull();
  });
  it("remembers which world he is in, also after a reload, and where he stood", () => {
    setPlace("forest"); expect(getPlace()).toBe("forest"); expect(sessionStorage.getItem("goblin.place")).toBe("forest");
    const s = { x: 1, y: 2, z: 3, face: 0, yaw: 1 }; rememberSpot(s); expect(lastSpot()).toEqual(s);
  });
});
