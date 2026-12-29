/** The poses of the rainbow dragon, each a painting of its own on a sheet of the same size. */
const poses = ["stand", "roar", "down"] as const;
export type Pose = (typeof poses)[number];
export const portrait = (pose: Pose) => `/splash/boss-${pose}.webp`;

/** All three lie on top of each other, so that none has to be fetched in the middle of a fight. */
export function Beast({ pose = "stand" }: { pose?: Pose }) {
  return (
    <span className="rainbowBeast" data-pose={pose}>
      {poses.map((p) => (
        <img key={p} src={portrait(p)} alt="" hidden={p !== pose} />
      ))}
    </span>
  );
}
