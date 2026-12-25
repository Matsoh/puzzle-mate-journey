// Smidde tagger, emalje og sporer. Bruk samme krone på tronen og i garderoben.
import * as T from "three";
import { at, merge, tint } from "./kit";

export function crownGeometry() {
  const gold = 0xffb72d,
    ruby = 0xdd1846;
  const pieces = [
    tint(new T.CylinderGeometry(0.36, 0.315, 0.14, 24, 1, true), gold),
    tint(new T.CylinderGeometry(0.34, 0.305, 0.151, 24), 0x8e163d),
  ];
  for (const y of [-0.065, 0.069])
    pieces.push(
      tint(
        at(new T.TorusGeometry(y > 0 ? 0.353 : 0.32, 0.024, 6, 28), 0, y, 0, Math.PI / 2),
        0xffdb66,
      ),
    );
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      x = Math.sin(a),
      z = Math.cos(a),
      tall = i % 2 ? 0.14 : 0.245;
    pieces.push(
      tint(
        at(new T.ConeGeometry(0.116, tall, 4), x * 0.359, 0.061 + tall / 2, z * 0.359, 0, a),
        gold,
      ),
      tint(at(new T.SphereGeometry(0.038, 8, 6), x * 0.36, 0.056 + tall, z * 0.36), 0xffeb91, 0.2),
      tint(
        at(new T.OctahedronGeometry(0.057), 0.353 * x, 0, 0.353 * z, 0, a, 0, [1, 1.25, 0.59]),
        i % 2 ? 0x52e7ed : ruby,
        0.29,
      ),
    );
  }
  return merge(pieces);
}

export function spottedCape(river=false) {
  // A flared, pleated cape draped down the back, with a scalloped gold hem.
  const fabric = new T.PlaneGeometry(1, 1, 32, 9),
    pos = fabric.attributes["position"]!;
  const point = (u: number, v: number) =>
    new T.Vector3(
      u * (0.326 + v * 0.254),
      0.93 - v * (0.83 + 0.03 * Math.cos(u * 16)),
      -0.31 - 0.292 * v + u * u * 0.156 - 0.039 * Math.cos(16 * u) * (0.37 + v),
    );
  for (let i = 0; i < pos.count; i++) {
    const p = point(pos.getX(i) * 2, 0.5 - pos.getY(i));
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  fabric.computeVertexNormals();
  const pieces = [tint(fabric, (p) => new T.Color(river ? Math.cos(22*p.x)>0.3?0x1774d6:0x25399e : Math.cos(22 * p.x) > 0.3 ? 0xbd193f : 0x9b1639))];
  for (let i = 0; i < 3; i++)
    for (let j = -2; j <= 2; j++) {
      const p = point(j * 0.38 + (i % 2 ? 0.115 : 0), 0.19 + i * 0.295);
      pieces.push(
        tint(
          at(river?new T.OctahedronGeometry(0.041):new T.SphereGeometry(0.045, 8, 6), p.x, p.y, p.z - 0.01, 0, 0, 0, river?[.76,1.64,.69]:[1.26, 1, 0.65]),
          river?0x62faff:0xffe7bf,river?.67:0,
        ),
      );
    }
  const trim = new T.CatmullRomCurve3(
    Array.from({ length: 33 }, (_, i) => point(i / 16 - 1, 0.976)),
  );
  pieces.push(tint(new T.TubeGeometry(trim, 48, 0.018, 6), 0xffc249));
  return merge(pieces);
}

export function littleKing(cap = 0xc5284f) {
  const body = [
    tint(at(new T.SphereGeometry(0.31, 14, 9), 0, 0.342, 0, 0, 0, 0, [1, 1.16, 1]), 0xffe2ae),
    tint(at(new T.SphereGeometry(0.49, 18, 10), 0, 0.675, 0, 0, 0, 0, [1, 0.61, 1]), cap),
    tint(at(new T.CylinderGeometry(0.45, 0.326, 0.067, 16), 0, 0.53, 0), 0xffb354),
    crownGeometry().scale(0.56, 0.56, 0.56).translate(0, 0.962, 0),
  ];
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4;
    body.push(
      tint(
        at(new T.SphereGeometry(0.076, 7, 5), 0.408 * Math.cos(a), 0.815, 0.408 * Math.sin(a)),
        0xffefd3,
      ),
    );
  }
  for (const s of [-1, 1]) {
    body.push(
      tint(
        at(new T.SphereGeometry(0.053, 9, 6), s * 0.112, 0.348, 0.289, 0, 0, 0, [1, 1.42, 0.64]),
        0x210e20,
      ),
    );
    body.push(tint(at(new T.SphereGeometry(0.019, 6, 4), s * 0.112, 0.38, 0.313), 0xffffff, 0.37));
    body.push(tint(at(new T.SphereGeometry(0.114, 8, 6), s * 0.172, 0.106, 0.082), 0x733547));
  }
  return merge(body);
}
